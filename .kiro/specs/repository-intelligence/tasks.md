# Repository Intelligence Tasks

## Foundation

- [x] Define the repository registration boundary and authorized GitHub identity fields.
- [x] Define the Inngest ingestion event and ScanRun lifecycle states.
- [x] Define the repository tree filtering and secret-exclusion policy.
- [x] Define deterministic AST fingerprint requirements.

## Implementation Roadmap

- [ ] Implement repository registration and authorization checks.
- [ ] Implement revision-pinned cloning in an isolated workspace.
- [ ] Implement file hierarchy parsing and metadata indexing.
- [ ] Implement normalized AST fingerprint generation for supported languages.
- [ ] Persist ingestion batches with idempotent scan and path keys.
- [ ] Add webhook listening for repository changes.
- [ ] Add retry-safe failure diagnostics and cleanup.
- [ ] Add scan progress reporting to the dashboard.
- [ ] Add retention and re-scan reconciliation for stale metadata.
