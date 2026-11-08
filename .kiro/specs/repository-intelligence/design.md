# Repository Intelligence Design

## Architecture

The dashboard or webhook handler emits an Inngest repository-ingestion event after authorization. The ingestion function creates a `ScanRun`, clones the repository at a requested ref in an isolated workspace, resolves the commit SHA, and walks the tree using an allowlist-based file policy. Source files are parsed with a syntax-aware parser. Normalized AST structure is hashed to produce a deterministic fingerprint while source metadata is stored for indexing.

The Prisma layer should model the relationship between an authorized `Repository` and its `ScanRun` records. A repository stores provider identity, owner/name, default branch, authorization metadata, and timestamps. A scan run stores the commit SHA, status, file counts, fingerprint counts, diagnostics summary, and lifecycle timestamps. File-level metadata may be represented by a scan-file relation or a dedicated indexed file table keyed by scan and path. Tokens remain outside these models.

Inngest steps should be idempotent: register or reconcile the repository, create or resume the scan run, clone and inspect the revision, persist batches of metadata, and finalize the result. Each step has a bounded retry policy and cleans up its workspace in a finalization path.

## Data Flow

```mermaid
sequenceDiagram
    actor User
    participant Dashboard
    participant Auth as Better Auth
    participant Inngest
    participant Worker as Ingestion Worker
    participant GitHub
    participant Prisma
    participant Sandbox

    User->>Dashboard: Register authorized repository
    Dashboard->>Auth: Validate session and repository access
    Auth-->>Dashboard: Authorized identity
    Dashboard->>Prisma: Upsert Repository metadata
    Dashboard->>Inngest: Send repository.ingest event
    Inngest->>Worker: Run ingestion steps
    Worker->>Prisma: Create or resume ScanRun
    Worker->>GitHub: Clone requested revision
    GitHub-->>Sandbox: Repository tree at commit SHA
    Worker->>Sandbox: Enumerate allowed files
    Worker->>Sandbox: Parse source ASTs
    Worker->>Worker: Normalize AST and hash fingerprints
    Worker->>Prisma: Persist file metadata and fingerprints
    Worker->>Prisma: Finalize ScanRun status and counts
    Prisma-->>Dashboard: Scan progress and result
```

## Failure and Security Boundaries

Authorization happens before clone. The clone and parser run in a restricted workspace with no application secrets. Batch writes are idempotent by scan and path. Parse failures are isolated to individual files, while clone, authorization, and persistence failures fail the scan with a retryable status.
