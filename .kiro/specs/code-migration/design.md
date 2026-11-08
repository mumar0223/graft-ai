# Code Migration Design

## Distributed Architecture

The Inngest nightly cron runs at `0 0 * * *`, loads active monitored repositories, and fans out bounded migration or verification events. Each event includes a user-scoped repository identifier, source revision, approved finding set, and idempotency key. Workers run in isolated workspaces and never receive host credentials.

The migration worker loads the approved findings, parses target files with Babel or the TypeScript Compiler API, and applies only registered AST recipes. It records source fingerprints, rule IDs, tool versions, and a deterministic unified diff. A validation step runs syntax checks, isolated unit and regression suites, and `npx tsc --noEmit`. Failed gates stop the workflow.

After validation, an authorized GitHub adapter reconciles the branch and commit, then opens or updates a pull request. Prisma stores user-owned migration job state and links back to `Repository`, `ScanJob`, and `DeprecationFinding`. Every branch and pull-request operation checks the verified user authorization before writing.

## ScanJob State Machine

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

## Verification Boundary

The verification workflow is registered in Inngest, but production branch push remains gated by the sandbox and typecheck requirements. A PR cannot be created from a failed or ambiguous patch. Branch, commit, and pull-request operations are idempotent and scoped to the authorized repository.
