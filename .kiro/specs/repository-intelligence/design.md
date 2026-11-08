# Repository Intelligence Design

## Architecture

The public dashboard or an authorized webhook emits a repository-ingestion event only after `getVerifiedSession()` confirms the user. The Inngest ingestion function creates or reconciles a user-owned `Repository`, creates a user-owned `ScanJob`, clones the requested revision inside an isolated workspace, and records the resolved commit SHA.

The worker walks an allowlisted tree, excludes secrets and generated output, and parses supported source files with syntax-aware parsers. A normalized AST fingerprint lets later scans skip unchanged files. File metadata and scan outcomes are written in idempotent batches. Parse failures are isolated to individual files and never expose file contents in logs.

The Prisma relational boundary is:

- `User` owns `Session[]`, `Repository[]`, `ScanJob[]`, and `DeprecationFinding[]`.
- `Repository` has required `userId`, belongs to one user, owns scan jobs and findings, and stores health metrics.
- `ScanJob` has required `userId` and `repositoryId`, with `onDelete: Cascade` ownership cleanup.
- `DeprecationFinding` has required `userId` and `repositoryId`, optional `scanJobId`, and retains `originalCode` and `proposedCode` for review.

A health score service converts configured metrics into a deterministic score. The score calculation is a pure step so it can be tested independently and replayed for the same scan input.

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
    Dashboard->>Prisma: Upsert User-owned Repository
    Dashboard->>Inngest: Send repository.ingest
    Inngest->>Worker: Run ingestion steps
    Worker->>Prisma: Create or resume user-owned ScanJob
    Worker->>GitHub: Clone authorized revision
    GitHub-->>Sandbox: Revision-pinned repository tree
    Worker->>Sandbox: Filter and enumerate files
    Worker->>Sandbox: Parse source ASTs and fingerprint files
    Worker->>Prisma: Persist metadata and fingerprints
    Worker->>Worker: Compute health score
    Worker->>Prisma: Persist score and ScanJob status
    Prisma-->>Dashboard: User-scoped scan result
```

## Failure Boundaries

Authorization occurs before clone. The clone and parser have no application secrets. Batch writes use scan-and-path idempotency keys. Clone, authorization, and database failures produce retryable job states; individual parse failures produce bounded diagnostics and do not stop unrelated files.
