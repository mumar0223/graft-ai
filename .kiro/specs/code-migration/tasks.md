# Code Migration Tasks

## Current Foundation

- [x] Define approved finding inputs and user-scoped migration boundaries.
- [x] Register the Inngest nightly cron at `0 0 * * *`.
- [x] Register the pull-request verification workflow and its validation result shape.
- [x] Define the `QUEUED -> RUNNING -> COMPLETED` ScanJob state machine with failure and retry paths.
- [x] Define deterministic patch metadata, unified diff, sandbox, and typecheck gates.
- [x] Define the authorized branch and pull-request reconciliation boundary.

## Implementation Roadmap

- [ ] Implement the AST codemod recipe registry and approved-finding dispatch.
- [ ] Implement deterministic patch and unified diff generation.
- [ ] Implement isolated syntax, unit, regression, and `npx tsc --noEmit` validation.
- [ ] Implement user-scoped migration persistence and idempotent retries.
- [ ] Implement automated authorized branch push.
- [ ] Implement GitHub pull-request creation and reconciliation.
- [ ] Add rollback metadata and branch cleanup policy.
- [ ] Add end-to-end fixtures for successful, rejected, and ambiguous migrations.
- [ ] Add redacted diagnostics and validation artifact retention.
