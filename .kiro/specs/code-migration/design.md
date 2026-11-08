# Design Document

## Overview

Code Migration consumes approved user-owned `DeprecationFinding` records, applies registered AST recipes, generates deterministic patches, validates them in a restricted sandbox, and coordinates authorized branch and pull-request operations. Inngest runs the nightly fan-out at `0 0 * * *` and uses bounded concurrency and idempotency keys.

## Components and Interfaces

### Nightly Dispatcher

The Inngest cron loads active monitored repositories visible to the verified tenant boundary and sends one idempotent event per repository or migration batch. It must not include credentials in event data.

### AST Recipe Registry

The registry maps finding rule IDs to Babel or TypeScript Compiler API recipes. A recipe receives a revision-pinned source file and approved finding context, then returns transformed syntax or a safe refusal. Regex replacement is prohibited.

### Patch Generator

The patch generator compares the source revision with transformed output and emits a deterministic unified diff containing source fingerprints, rule IDs, tool versions, and changed paths.

### Verification Sandbox

The sandbox parses changed files, runs isolated unit and regression suites, and runs `npx tsc --noEmit`. It applies timeouts, resource limits, cleanup, and diagnostic redaction.

### GitHub Branch and Pull Request Adapter

The adapter verifies repository authorization, creates or reconciles an idempotent branch and commit, and creates or updates a pull request only after every validation gate passes.

### Interfaces

```text
MigrationJob {
  userId: string
  repositoryId: string
  scanJobId: string
  findingIds: string[]
  sourceRevision: string
  idempotencyKey: string
}

ValidationResult {
  syntaxPassed: boolean
  testsPassed: boolean
  typecheckPassed: boolean
  diagnostics: string[]
}

PullRequestRequest {
  repositoryId: string
  branchName: string
  patchId: string
  validation: ValidationResult
}
```

## Data Models

- `User` owns the repository, scan, finding, and migration access boundary.
- `Repository` identifies the authorized GitHub target and belongs to one user.
- `ScanJob` transitions through `QUEUED`, `RUNNING`, `COMPLETED`, or `FAILED` and belongs to one user and repository.
- `DeprecationFinding` belongs to one user and repository, optionally references a scan job, and stores `originalCode` and `proposedCode`.
- Patch metadata stores source revision, finding IDs, rule IDs, fingerprints, tool versions, unified diff, and reversibility information.
- Validation metadata stores syntax, test, typecheck, sandbox, and redacted diagnostic outcomes.

## Correctness Properties

- A patch changes only files and findings approved for the migration job.
- Applying a migration to the same revision with the same rule and tool version produces the same patch identity and unified diff.
- A failed validation gate cannot create or update a branch or pull request.
- Every branch and pull-request write is authorized for the verified user and target repository.
- Retrying a migration reconciles the same job, branch, commit, and pull request instead of duplicating them.
- A completed patch can be reversed using its recorded source revision and patch metadata.

## Error Handling

Unsupported syntax yields a review-required refusal and leaves the source unchanged. Parse, test, or typecheck failures mark the job `FAILED`, persist only redacted diagnostics, and prevent branch publication. GitHub authorization failures stop before writes. Network and transient database failures may retry with the same idempotency key. Sandboxed workspaces and temporary credentials are cleaned up on every path.

## Testing Strategy

Test AST recipes with unchanged, expected, unsupported, ambiguous, idempotent, and reversible fixtures. Test patch determinism and scope from fixed source revisions. Test the state machine and retry reconciliation with an isolated database. Test sandbox timeouts, resource limits, secret redaction, and failed validation gates. Test GitHub adapters with authorized and unauthorized repository doubles. Run `npx tsc --noEmit` before any pull-request operation.

## State Machine

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> RUNNING: worker claims idempotency key
    RUNNING --> COMPLETED: patch verified
    RUNNING --> FAILED: parse, test, or typecheck failure
    FAILED --> QUEUED: safe retry requested
    COMPLETED --> COMPLETED: reconcile existing result
```

## Distributed Fan-Out Sequence

```mermaid
sequenceDiagram
    participant Cron as Inngest Cron
    participant Dispatcher
    participant Prisma
    participant Worker as Migration Workers
    participant AST as AST Recipe Registry
    participant Sandbox
    participant GitHub
    participant PR as Pull Request

    Cron->>Dispatcher: Trigger 0 0 * * *
    Dispatcher->>Prisma: Load active user-owned repositories
    Dispatcher->>Dispatcher: Build bounded idempotent fan-out
    Dispatcher->>Worker: Dispatch repository migration jobs
    Worker->>Prisma: Claim ScanJob as RUNNING
    Worker->>AST: Apply approved AST recipes
    AST-->>Worker: Proposed source changes
    Worker->>Worker: Generate deterministic unified diff
    Worker->>Sandbox: Validate syntax, tests, and npx tsc --noEmit
    alt All gates pass
        Worker->>GitHub: Push authorized branch
        GitHub-->>Worker: Commit and branch reference
        Worker->>GitHub: Create or reconcile PR
        GitHub-->>PR: Reviewable migration
        Worker->>Prisma: Mark ScanJob COMPLETED
    else Any gate fails
        Worker->>Prisma: Mark ScanJob FAILED with safe diagnostics
    end
```
