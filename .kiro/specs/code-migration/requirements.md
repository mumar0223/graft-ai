# Code Migration Requirements

## Feature Summary

Code Migration turns approved dependency findings into safe AST transformations, generates reviewable unified diffs, validates the result, and opens a GitHub pull request from an isolated branch. Nightly Inngest orchestration fans work out across repositories and findings while preserving deterministic and reversible patches.

## User Stories

- As a repository owner, I want approved modernization findings converted into minimal source patches.
- As a maintainer, I want each patch reviewed as a unified diff before it changes a branch.
- As an operator, I want nightly migrations to process repositories in parallel without cross-repository state leakage.
- As a reviewer, I want a pull request to explain the rule, affected files, validation results, and rollback branch.
- As a security owner, I want automated GitHub writes restricted to repositories explicitly authorized by the user.

## Acceptance Criteria

- WHEN an approved finding has a supported codemod THE SYSTEM SHALL parse the target file and apply the transformation through an AST API.
- WHEN a codemod runs THE SYSTEM SHALL generate a deterministic unified diff limited to the approved files and rule scope.
- WHEN a transformation would produce ambiguous or unsupported syntax THE SYSTEM SHALL leave the file unchanged and record a review-required result.
- WHEN a patch is generated THE SYSTEM SHALL validate syntax, run the configured isolated tests, and run `npx tsc --noEmit` before pull-request creation.
- WHEN any required validation fails THE SYSTEM SHALL NOT push a branch or open a pull request and SHALL persist the failure reason without secrets.
- WHEN all required validation passes THE SYSTEM SHALL create an authorized Git branch with the patch and push only to the approved repository.
- WHEN a validated branch is available THE SYSTEM SHALL open a pull request containing the migration summary, findings, diff scope, and validation results.
- WHEN the nightly cron fires at `0 0 * * *` THE SYSTEM SHALL fan out eligible repository migration jobs with bounded concurrency and idempotency keys.
- WHEN a migration job is retried THE SYSTEM SHALL reconcile existing branches and pull requests instead of creating duplicate work.
- WHEN a user requests rollback THE SYSTEM SHALL provide the generated patch identity and branch history needed to reverse the migration.
