# Code Migration Requirements

## Feature Introduction

Code Migration turns approved user-owned deprecation findings into deterministic AST patches, validates them in an isolated sandbox, and coordinates authorized pull-request verification through Inngest. The nightly workflow fans out across active repositories without crossing tenant boundaries.

## User Stories

- As a repository owner, I want an approved finding transformed into a minimal reviewable patch.
- As a maintainer, I want the generated branch checked before a pull request is opened.
- As an operator, I want nightly scans and migration verification to fan out with bounded concurrency and retry safety.
- As a reviewer, I want a pull request to explain the rule, original code, proposed code, patch scope, and validation outcome.
- As a security owner, I want branch writes limited to repositories authorized by the verified user.

## Acceptance Criteria

- WHEN an approved user-owned finding has a supported codemod THE SYSTEM SHALL parse the target file and apply the migration through an AST visitor.
- WHEN a codemod completes THE SYSTEM SHALL generate a deterministic unified diff limited to the approved finding and repository revision.
- WHEN a generated patch contains unsupported or ambiguous syntax THE SYSTEM SHALL leave the target unchanged and mark the migration for review.
- WHEN the nightly cron fires at `0 0 * * *` THE SYSTEM SHALL fan out eligible active repository jobs through Inngest with bounded concurrency and idempotency keys.
- WHEN a migration branch is prepared THE SYSTEM SHALL run syntax checks, isolated regression tests, and `npx tsc --noEmit` before pull-request creation.
- WHEN any required validation fails THE SYSTEM SHALL stop branch publication and persist safe failure diagnostics.
- WHEN all required verification gates pass THE SYSTEM SHALL push only to an authorized repository branch and create or reconcile the corresponding pull request.
- WHEN a migration job is retried THE SYSTEM SHALL reconcile existing state rather than create duplicate branches, commits, or pull requests.
- WHEN a user requests migration status THE SYSTEM SHALL return only jobs, patches, and pull requests belonging to the verified session user.
