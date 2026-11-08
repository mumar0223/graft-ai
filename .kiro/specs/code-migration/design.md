# Code Migration Design

## Architecture

An Inngest nightly cron scheduled at `0 0 * * *` queries eligible repositories and approved findings, then fans out one idempotent job per repository and migration batch. Each job loads a revision-pinned workspace, groups compatible findings, and invokes AST codemod recipes. Recipes use TypeScript Compiler API or Babel AST operations and emit a deterministic file set.

The worker creates a patch artifact containing the source revision, rule IDs, tool versions, file fingerprints, and unified diff. A validation step parses changed files, runs isolated unit/regression suites, and executes `npx tsc --noEmit`. Only a successful validation result can reach branch publication. A GitHub adapter checks repository authorization, creates or reconciles a branch, pushes the patch, and opens or updates a pull request. Secrets stay in runtime configuration and never enter events, logs, artifacts, or PR text.

Prisma records migration jobs, patch metadata, validation runs, branch references, and pull-request state. Idempotency keys should combine repository, source revision, finding set, and codemod version. A failed job retains safe diagnostics and can be retried without reapplying an already reconciled patch.

## Sequence

```mermaid
sequenceDiagram
    participant Cron as Inngest Cron
    participant Fanout as Batch Dispatcher
    participant Worker as Migration Worker
    participant Prisma
    participant AST as AST Codemods
    participant Sandbox
    participant GitHub
    participant Reviewer as Pull Request

    Cron->>Fanout: Trigger at 0 0 * * *
    Fanout->>Prisma: Load eligible repositories and findings
    Fanout->>Worker: Dispatch bounded repository batches
    Worker->>Prisma: Create or resume migration job
    Worker->>AST: Apply approved syntax-aware transforms
    AST-->>Worker: Deterministic changed files
    Worker->>Worker: Generate unified diff and patch metadata
    Worker->>Sandbox: Parse, test, and run npx tsc --noEmit
    Sandbox-->>Worker: Validation result
    alt Validation passes
        Worker->>GitHub: Create or reconcile authorized branch
        GitHub-->>Worker: Branch and commit reference
        Worker->>GitHub: Open or update pull request
        GitHub-->>Reviewer: Reviewable modernization PR
        Worker->>Prisma: Persist success and PR state
    else Validation fails
        Worker->>Prisma: Persist safe failure diagnostics
    end
```

## Parallelism and Recovery

The dispatcher limits concurrent jobs to protect GitHub and database resources. Each repository job runs in an isolated workspace and deletes it after completion. Branch and pull-request operations are guarded by idempotency keys. Partial failures are visible in migration status and do not allow later jobs to bypass validation gates.
