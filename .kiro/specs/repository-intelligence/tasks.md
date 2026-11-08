# Repository Intelligence Tasks

## Current Foundation

- [x] Define the user-relational Prisma schema for `User`, `Session`, `Repository`, `ScanJob`, and `DeprecationFinding` with cascade ownership cleanup.
- [x] Protect the dashboard cockpit with verified user sessions and user-scoped repository queries.
- [x] Define repository, scan-job, and health-score metadata boundaries.
- [x] Define the repository-ingestion Inngest event and scan lifecycle states.

## Implementation Roadmap

- [ ] Implement repository registration with GitHub ownership and authorization checks.
- [ ] Implement the webhook listener for authorized repository changes.
- [ ] Implement revision-pinned cloning in an isolated workspace.
- [ ] Implement file hierarchy indexing and secret/generated-file exclusion.
- [ ] Implement deterministic AST fingerprint generation.
- [ ] Persist scan metadata and fingerprints with idempotent user-scoped keys.
- [ ] Implement health score calculation from dependency and deprecation metrics.
- [ ] Add retry-safe failure diagnostics and workspace cleanup.
- [ ] Add scan progress and history to the dashboard cockpit.
