# Requirements Document

## Introduction

Code Migration turns approved user-owned deprecation findings into deterministic AST patches, validates them in an isolated sandbox, and coordinates authorized pull-request verification through Inngest. The nightly workflow fans out across active repositories without crossing tenant boundaries.

## Requirements

### Requirement 1
**User Story:** As a repository owner, I want an approved finding transformed into a minimal reviewable patch, so that obsolete code can be modernized safely.

#### Acceptance Criteria
1. WHEN an approved user-owned finding has a supported codemod THE SYSTEM SHALL parse the target file and apply the migration through an AST visitor.
2. WHEN a codemod completes THE SYSTEM SHALL generate a deterministic unified diff limited to the approved finding and repository revision.
3. WHEN a generated patch contains unsupported or ambiguous syntax THE SYSTEM SHALL leave the target unchanged and mark the migration for review.

### Requirement 2
**User Story:** As an operator, I want nightly scans and migration verification to fan out safely, so that active repositories are processed without duplicate work.

#### Acceptance Criteria
1. WHEN the nightly cron fires at `0 0 * * *` THE SYSTEM SHALL fan out eligible active repository jobs through Inngest with bounded concurrency and idempotency keys.
2. WHEN a migration job is retried THE SYSTEM SHALL reconcile existing state rather than create duplicate branches, commits, or pull requests.
3. WHEN a user requests migration status THE SYSTEM SHALL return only jobs, patches, and pull requests belonging to the verified session user.

### Requirement 3
**User Story:** As a maintainer, I want the generated branch checked before a pull request is opened, so that failed patches never reach review.

#### Acceptance Criteria
1. WHEN a migration branch is prepared THE SYSTEM SHALL run syntax checks, isolated regression tests, and `npx tsc --noEmit` before pull-request creation.
2. WHEN any required validation fails THE SYSTEM SHALL stop branch publication and persist safe failure diagnostics.
3. WHEN all required verification gates pass THE SYSTEM SHALL push only to an authorized repository branch and create or reconcile the corresponding pull request.

### Requirement 4
**User Story:** As a reviewer, I want a pull request to explain the migration, so that I can evaluate and reverse it when necessary.

#### Acceptance Criteria
1. WHEN a pull request is created THE SYSTEM SHALL include the rule, original code, proposed code, patch scope, and validation outcome.
2. WHEN a migration is completed THE SYSTEM SHALL retain the source revision, patch identity, branch reference, and verification result.
3. WHEN a rollback is requested THE SYSTEM SHALL expose the patch and branch metadata required to reverse the migration.
