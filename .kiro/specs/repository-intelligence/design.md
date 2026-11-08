# Design Document

## Overview

Repository Intelligence is the user-scoped ingestion foundation for Graft. It receives an authorized repository request, creates a `ScanJob`, inspects a revision inside an isolated workspace, records source metadata and AST fingerprints, computes a health score, and exposes the result to the protected dashboard. Inngest steps are idempotent so retries do not cross users or duplicate scan state.

## Components and Interfaces

### Protected Dashboard and Authorization

The dashboard and repository actions call `getVerifiedSession()` from `lib/auth/session.ts`. The verified user ID is required for every repository lookup and Inngest event. Authorization must complete before GitHub access.

### Repository Ingestion Function

The Inngest ingestion function accepts a user-scoped repository identity, owner, repository name, requested revision, and default branch. It creates or reconciles a `Repository`, creates a `ScanJob`, and dispatches bounded processing steps.

### Isolated Tree Worker

The worker clones the authorized revision into an isolated workspace, filters the tree with an allowlist, parses supported source files, normalizes AST structure, and computes deterministic fingerprints. It must not receive application secrets.

### Health Score Service

The health score service accepts dependency counts, deprecation counts, scan freshness, and configured weighting. It returns a deterministic score and persists it with the repository scan result.

### Interfaces

```text
RepositoryIngestionEvent {
  userId: string
  repositoryId: string
  owner: string
  repoName: string
  revision?: string
}

ScanJobResult {
  userId: string
  repositoryId: string
  commitSha: string
  indexedFiles: number
  fingerprintedFiles: number
  healthScore: number
  status: QUEUED | RUNNING | COMPLETED | FAILED
}
```

## Data Models

- `User` owns `Session[]`, `Repository[]`, `ScanJob[]`, and `DeprecationFinding[]`.
- `Repository` has required `userId`, belongs to one user, owns scan jobs and findings, and stores health metrics.
- `ScanJob` has required `userId` and `repositoryId`, with cascade ownership cleanup.
- `DeprecationFinding` has required `userId` and `repositoryId`, optional `scanJobId`, and retains `originalCode` and `proposedCode`.
- Indexed file metadata and fingerprints are keyed by scan and path so the same revision can be reconciled idempotently.

## Correctness Properties

- Every repository, scan job, and finding returned to a user has a `userId` equal to the verified session user.
- An unauthorized repository cannot reach clone, parse, or persistence steps.
- Reprocessing the same repository revision produces equivalent scan metadata and fingerprints.
- The health score is deterministic for identical metric inputs.
- A parse failure for one file does not discard successful metadata for unrelated eligible files.

## Error Handling

Authorization failures stop the workflow before clone. Clone and persistence failures produce retryable `ScanJob` failures with redacted diagnostics. Unsupported or unreadable files produce bounded file-level diagnostics and do not expose source contents. Workspace cleanup runs after success and failure. Duplicate ingestion events reconcile by repository, revision, scan, and path identity.

## Testing Strategy

Test authorization and user isolation with cross-user repository requests. Test tree filtering with secret, generated, dependency-cache, and ordinary source fixtures. Test AST fingerprint determinism and health-score purity with repeated inputs. Test retry and duplicate-event reconciliation with an isolated database. Run target-repository parsing and execution only in the configured sandbox.

## Sequence

```mermaid
sequenceDiagram
    actor User
    participant Dashboard
    participant Auth as getVerifiedSession
    participant Inngest
    participant Worker as Ingestion Worker
    participant GitHub
    participant Sandbox
    participant Prisma

    User->>Dashboard: Register or scan repository
    Dashboard->>Auth: Verify graft_session_token
    Auth-->>Dashboard: User and verified session
    Dashboard->>Prisma: Upsert user-owned Repository
    Dashboard->>Inngest: Send repository.ingest
    Inngest->>Worker: Run ingestion steps
    Worker->>Prisma: Create or resume user-owned ScanJob
    Worker->>GitHub: Clone authorized revision
    GitHub-->>Sandbox: Revision-pinned repository tree
    Worker->>Sandbox: Filter and enumerate files
    Worker->>Sandbox: Parse ASTs and fingerprint files
    Worker->>Prisma: Persist metadata and fingerprints
    Worker->>Worker: Compute health score
    Worker->>Prisma: Persist score and ScanJob status
    Prisma-->>Dashboard: User-scoped scan result
```
