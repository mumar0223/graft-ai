# Code Migration Tasks

## Foundation

- [x] Define approved finding inputs and codemod recipe boundaries.
- [x] Define deterministic patch metadata and unified diff requirements.
- [x] Define migration job, validation, branch, and pull-request states.
- [x] Define the nightly Inngest schedule and bounded fan-out model.
- [x] Define validation gates for syntax checks, isolated tests, and `npx tsc --noEmit`.

## Implementation Roadmap

- [ ] Implement AST codemod recipe registry and rule dispatch.
- [ ] Implement deterministic patch and unified diff generation.
- [ ] Implement isolated validation runs and artifact redaction.
- [ ] Implement migration job persistence and idempotent retries.
- [ ] Implement nightly cron fan-out at `0 0 * * *`.
- [ ] Implement authorized branch creation and push.
- [ ] Implement GitHub pull-request creation and reconciliation.
- [ ] Add rollback metadata and branch cleanup policy.
- [ ] Add end-to-end fixtures for successful, rejected, and ambiguous migrations.
