# Requirements Document

## Introduction

Code Migration coordinates Graft's implemented user-facing modernization shell and Inngest workflow boundaries, including repository ingestion, deprecation scanning, nightly fan-out, and pull-request verification. The current product also includes dual-layer sessions, Prisma 7 user relations, the protected cockpit, and the Hyper Crimson landing experience. AST codemods, deterministic patches, sandbox execution, and authorized GitHub writes remain future implementation gates.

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

### Requirement 5
**User Story:** As an authenticated product user, I want the modernization workflow and cockpit to be accessible through a coherent session-aware interface, so that I can move from landing to dashboard safely.

#### Acceptance Criteria
1. WHEN the public landing page renders THE SYSTEM SHALL provide session-aware dashboard or sign-in/get-started navigation.
2. WHEN the nightly modernization cron is registered THE SYSTEM SHALL expose the `nightlyModernizationCron` workflow at `0 0 * * *`.
3. WHEN a pull-request verification event is received THE SYSTEM SHALL route it to the registered `verifyPullRequest` workflow.

### Requirement 6
**User Story:** As an operator, I want auth and database runtime failures handled predictably, so that migration entry points remain understandable and do not expose credentials.

#### Acceptance Criteria
1. WHEN login or signup encounters Prisma `P1000` THE SYSTEM SHALL return a clear user-facing database-authentication response without returning credentials or raw connection details.
2. WHEN the Prisma pool is created for Neon THE SYSTEM SHALL apply the configured SSL option, maximum connection count, idle timeout, connection timeout, and idle-error listener.
3. WHEN a valid session is present in the five-minute Layer 1 cache THE SYSTEM SHALL complete `getVerifiedSession()` through the immediate cache fast path.
4. WHEN a client session consumer mounts or regains focus THE SYSTEM SHALL revalidate `/api/auth/session` and expose a callable `mutate()` refresh operation.

### Requirement 7
**User Story:** As a migration operator, I want a persistent operations sidebar and clean command header, so that I can move between modernization workflows without losing telemetry context.

#### Acceptance Criteria
1. WHEN the protected dashboard shell renders THE SYSTEM SHALL provide the Workspace links for Dashboard, Connect Repos, Codebase Map, Nightly Automations, Migration Studio, and Activity Logs.
2. WHEN the protected dashboard shell renders THE SYSTEM SHALL provide the Manage links for Profile, Security & Tokens, and Settings.
3. WHEN the dashboard header renders THE SYSTEM SHALL show command search, connected repository count, Run AST Sweep, and the user avatar chip in a 64px frosted navbar.
4. WHEN the sidebar renders THE SYSTEM SHALL show Worker Engine Ready, the authenticated user's profile card, and one-click sign out.

### Requirement 8
**User Story:** As a modernization operator, I want a durable five-stage pipeline with live progress, so that I can follow dependency auditing through PR preparation without client polling loops.

#### Acceptance Criteria
1. WHEN a `repo/modernize.requested` event is received THE SYSTEM SHALL execute Dependency Sentinel, Deep AST Archaeologist and Codebase Doctor, Vertex AI Codemod Synthesizer, Isolated Sandbox Verification, and Autonomous PR Generation in order.
2. WHEN a stage completes THE SYSTEM SHALL persist that stage's status, logs, tool calls, and own duration on the user-owned ScanJob.
3. WHEN a client connects to `/api/modernize/stream` THE SYSTEM SHALL emit the current ScanJob, stream changed stage snapshots through SSE, emit `done` on completion or failure, and close on abort.
4. WHEN the automation overview is opened THE SYSTEM SHALL provide filterable repositories and a sticky five-stage pipeline card.
5. WHEN the schedule view is opened THE SYSTEM SHALL provide searchable repository selection, armed state, recurrence modes, exact time pickers, and user-owned persistence.
6. WHEN the full pipeline view is opened THE SYSTEM SHALL provide stage diagnostics, tool calls, terminal logs, stage-specific durations, and stable user-selected stage navigation.
7. WHEN the portal dropdown opens THE SYSTEM SHALL position a searchable or non-searchable menu relative to its trigger without stretching or clipping its parent card.

### Requirement 9
**User Story:** As a maintainer, I want a protected Migration Studio and reviewable PR diff, so that I can inspect staged changes before pushing them to GitHub.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard/migrations` THE SYSTEM SHALL show user-owned repositories with PATCHED, PENDING, PR_OPENED, historical ScanJob, health, and review metrics.
2. WHEN an authenticated user opens `/dashboard/migrations/review?repo=<id>&file=<path>&job=<id>` THE SYSTEM SHALL load only owned findings and historical jobs and select the requested repository/file/job state.
3. WHEN the review studio renders a file THE SYSTEM SHALL provide Split and Unified views in one shared vertical scroll container with full context, line numbers, syntax colors, and code search matches.
4. WHEN the changed-files explorer is open THE SYSTEM SHALL provide a collapsible hierarchical tree with horizontal/vertical overflow and Repository/Branch footer metadata.
5. WHEN an approved migration is pushed THE SYSTEM SHALL call the authenticated GitHub API, update findings to `PR_OPENED`, update the ScanJob summary, and create a user-owned SUCCESS notification.

### Requirement 10
**User Story:** As an operator, I want pipeline completions and failures surfaced without notification polling, so that I receive actionable status at the moment a run ends.

#### Acceptance Criteria
1. WHEN a modernization pipeline completes or fails THE SYSTEM SHALL persist a SUCCESS or ERROR `Notification` with a review or diagnostics action URL.
2. WHEN the SSE stream emits `done` THE SYSTEM SHALL dispatch `graft:fetch-notifications` and show a dismissible completion or error toast.
3. WHEN the navbar notification popover mounts THE SYSTEM SHALL fetch once and refresh only on `graft:fetch-notifications`, never on an interval.
4. WHEN a notification is read, deleted, or cleared THE SYSTEM SHALL mutate only notifications owned by the verified session user.
