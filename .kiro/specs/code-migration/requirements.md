# Requirements Document

## Introduction

Code Migration coordinates Graft's implemented user-facing modernization shell and Inngest workflow boundaries: the five-stage `modernizeRepository` pipeline, per-repository scheduled sweeps, the nightly schedule keeper, and pull-request verification receipts. The current product also includes dual-layer sessions, Prisma 7 user relations, the protected cockpit, the Hyper Crimson landing experience, E2B (or static AST) pre-push verification, and authorized GitHub writes through the shared PR engine. Source AST codemods, stored unified diffs, the target repository's own typecheck and tests, and rollback metadata remain planned.

## Glossary

- **ScanJob**: One user-owned run of the five-stage modernization pipeline, with per-stage records in `stageLogs`.
- **Stage record**: A `stageLogs.stepN` entry holding that stage's status, logs, tool calls, `startedAt`, `completedAt`, and `durationMs`.
- **STAGED**: A run that passed verification but opened no pull request (Auto-Open PRs off, or the PR open failed); its diff waits for review.
- **Pre-push gate**: Stage 4 and the shared PR engine's verification (E2B micro-VM, or the weaker static AST fallback) that must pass before any GitHub write.
- **Shared PR engine**: `pushGitHubMigrationPr()`, the only code path that creates branches, commits, and pull requests.
- **PullRequest record**: A user-owned row for every pull request Graft opens, tagged with its source (Pipeline, Review, Agent Studio, Security, or Earlier).
- **Approval card**: An in-chat `pr_confirmation` card; a GitHub write happens only after the user clicks Approve on it.
- **Verified session**: The result of `getVerifiedSession()`, required on every protected page and API route.

## Requirements

### Requirement 1: Deterministic AST Codemod Patches
**User Story:** As a repository owner, I want an approved finding transformed into a minimal reviewable patch, so that obsolete code can be modernized safely.

Status: partly built. The `package.json` codemod (`updatePackageJsonVersions()`) is structural, deterministic, and refuses unsupported constraints (criterion 3). Source findings are applied by the strict exact-once `applyExactSnippetEdit()`, not an AST visitor; AST recipes and unified diffs (criteria 1 and 2) are planned in `.kiro/specs/source-codemods`.

#### Acceptance Criteria
1. WHEN an approved user-owned finding has a supported codemod THE SYSTEM SHALL parse the target file and apply the migration through an AST visitor.
2. WHEN a codemod completes THE SYSTEM SHALL generate a deterministic unified diff limited to the approved finding and repository revision.
3. WHEN a generated patch contains unsupported or ambiguous syntax THE SYSTEM SHALL leave the target unchanged and mark the migration for review.

### Requirement 2: Scheduled Sweeps and Retry-Safe Orchestration
**User Story:** As an operator, I want nightly scans and migration verification to fan out safely, so that active repositories are processed without duplicate work.

#### Acceptance Criteria
1. WHEN a repository's saved UTC run time arrives THE SYSTEM SHALL run exactly one sweep for it through its own delayed Inngest event, with a per-occurrence claim so duplicate events never scan twice.
2. WHEN a migration job is retried THE SYSTEM SHALL reconcile existing state rather than create duplicate branches, commits, or pull requests.
3. WHEN a user requests migration status THE SYSTEM SHALL return only jobs, patches, and pull requests belonging to the verified session user.

### Requirement 3: Pre-Pull-Request Verification Gate
**User Story:** As a maintainer, I want the generated branch checked before a pull request is opened, so that failed patches never reach review.

Status: partly built. Today the gate is `checkManifestInvariants()` plus the E2B ecosystem syntax check (or the labelled static AST fallback) on the exact changed files, run in Stage 4 and again in the PR engine. Running the target repository's regression tests and `tsc --noEmit` (criterion 1) is planned (source-codemods Requirement 4).

#### Acceptance Criteria
1. WHEN a migration branch is prepared THE SYSTEM SHALL run syntax checks, isolated regression tests, and `npx tsc --noEmit` before pull-request creation.
2. WHEN any required validation fails THE SYSTEM SHALL stop branch publication and persist safe failure diagnostics.
3. WHEN all required verification gates pass THE SYSTEM SHALL push only to an authorized repository branch and create or reconcile the corresponding pull request.

### Requirement 4: Reviewable and Reversible Pull Requests
**User Story:** As a reviewer, I want a pull request to explain the migration, so that I can evaluate and reverse it when necessary.

Status: planned. PR bodies list the changed files (or the caller's summary) and the verifier badge; rule IDs, source revision, patch identity, and rollback metadata are not stored.

#### Acceptance Criteria
1. WHEN a pull request is created THE SYSTEM SHALL include the rule, original code, proposed code, patch scope, and validation outcome.
2. WHEN a migration is completed THE SYSTEM SHALL retain the source revision, patch identity, branch reference, and verification result.
3. WHEN a rollback is requested THE SYSTEM SHALL expose the patch and branch metadata required to reverse the migration.

### Requirement 5: Session-Aware Product Entry
**User Story:** As an authenticated product user, I want the modernization workflow and cockpit to be accessible through a coherent session-aware interface, so that I can move from landing to dashboard safely.

#### Acceptance Criteria
1. WHEN the public landing page renders THE SYSTEM SHALL provide session-aware dashboard or sign-in/get-started navigation.
2. WHEN the nightly modernization cron is registered THE SYSTEM SHALL expose the `nightlyModernizationCron` workflow at `0 0 * * *`.
3. WHEN a pull-request verification event is received THE SYSTEM SHALL route it to the registered `verifyPullRequest` workflow.

### Requirement 6: Safe Auth and Database Failure Handling
**User Story:** As an operator, I want auth and database runtime failures handled predictably, so that migration entry points remain understandable and do not expose credentials.

#### Acceptance Criteria
1. WHEN login or signup encounters Prisma `P1000` THE SYSTEM SHALL return a clear user-facing database-authentication response without returning credentials or raw connection details.
2. WHEN the Prisma pool is created for Neon THE SYSTEM SHALL apply the configured SSL option, maximum connection count, idle timeout, connection timeout, and idle-error listener.
3. WHEN a valid session is present in the five-minute Layer 1 cache THE SYSTEM SHALL complete `getVerifiedSession()` through the immediate cache fast path.
4. WHEN a client session consumer mounts or regains focus THE SYSTEM SHALL revalidate `/api/auth/session` and expose a callable `mutate()` refresh operation.

### Requirement 7: Operations Sidebar and Command Header
**User Story:** As a migration operator, I want a persistent operations sidebar and clean command header, so that I can move between current modernization workflows without losing telemetry context.

#### Acceptance Criteria
1. WHEN the protected dashboard shell renders THE SYSTEM SHALL provide current Workspace links for Dashboard, Agent Studio at `/dashboard/agent-studio`, Connect Repos, Codebase Map at `/dashboard/codebase-map`, Nightly Automations, and Migration Studio at `/dashboard/migration-studio`.
2. WHEN the protected dashboard shell renders THE SYSTEM SHALL provide Manage links for Profile at `/dashboard/profile` and Settings at `/dashboard/settings`.
3. WHEN the dashboard header renders THE SYSTEM SHALL show command search, connected repository count, notifications, and the current primary repository action in the 64px frosted navbar.
4. WHEN a user opens Profile or Settings THE SYSTEM SHALL keep the view inside the authenticated two-panel cockpit and preserve the permanent dark Hyper Crimson theme.

### Requirement 8: Durable Five-Stage Pipeline with Live Progress
**User Story:** As a modernization operator, I want a durable five-stage pipeline with live progress, so that I can follow dependency auditing through PR preparation without client polling loops.

#### Acceptance Criteria
1. WHEN a `repo/modernize.requested` event is received THE SYSTEM SHALL execute Dependency Sentinel, Deep AST Archaeologist and Codebase Doctor, AI Codemod Synthesizer, Isolated Sandbox Verification, and Autonomous PR Generation in order, with at most one run per repository at a time and the dispatch's idempotency key preventing duplicate runs.
2. WHEN a stage completes THE SYSTEM SHALL persist that stage's status, logs, tool calls, and own duration on the user-owned ScanJob.
3. WHEN a client connects to `/api/modernize/stream` THE SYSTEM SHALL emit the current ScanJob, stream changed stage snapshots through SSE, emit `done` on completion or failure, and close on abort.
4. WHEN the automation overview is opened THE SYSTEM SHALL provide filterable repositories and a sticky five-stage pipeline card.
5. WHEN the schedule view is opened THE SYSTEM SHALL provide searchable repository selection, armed state, recurrence modes, exact time pickers, and user-owned persistence.
6. WHEN the full pipeline view is opened THE SYSTEM SHALL provide stage diagnostics, tool calls, terminal logs, stage-specific durations, and stable user-selected stage navigation.
7. WHEN the portal dropdown opens THE SYSTEM SHALL position a searchable or non-searchable menu relative to its trigger without stretching or clipping its parent card.

### Requirement 9: Migration Studio and PR Diff Review
**User Story:** As a maintainer, I want a protected Migration Studio and reviewable PR diff, so that I can inspect staged changes before pushing them to GitHub.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard/migration-studio` THE SYSTEM SHALL show user-owned repositories with PATCHED, PENDING, PR_OPENED, historical ScanJob, health, and review metrics.
2. WHEN an authenticated user opens `/dashboard/migration-studio/review?repo=<id>&file=<path>&job=<id>` THE SYSTEM SHALL load only owned findings and historical jobs and select the requested repository/file/job state.
3. WHEN the review studio renders a file THE SYSTEM SHALL provide Split and Unified views in one shared vertical scroll container with full context, line numbers, syntax colors, and code search matches.
4. WHEN the changed-files explorer is open THE SYSTEM SHALL provide a collapsible hierarchical tree with horizontal/vertical overflow and Repository/Branch footer metadata.
5. WHEN an approved migration is pushed THE SYSTEM SHALL call the authenticated GitHub API, update findings to `PR_OPENED`, update the ScanJob summary, and create a user-owned SUCCESS notification.

### Requirement 10: Pipeline Outcome Notifications
**User Story:** As an operator, I want pipeline completions and failures surfaced without notification polling, so that I receive actionable status at the moment a run ends.

#### Acceptance Criteria
1. WHEN a modernization pipeline completes or fails THE SYSTEM SHALL persist a SUCCESS, WARNING (sandbox rejected the patch), or ERROR `Notification` with a review or diagnostics action URL.
2. WHEN the SSE stream emits `done` THE SYSTEM SHALL dispatch `graft:fetch-notifications` and show a dismissible completion or error toast.
3. WHEN the navbar notification popover mounts THE SYSTEM SHALL fetch once and refresh only on `graft:fetch-notifications`, never on an interval.
4. WHEN a notification is read, deleted, or cleared THE SYSTEM SHALL mutate only notifications owned by the verified session user.

### Requirement 11: Coherent Migration Studio Routes
**User Story:** As a maintainer, I want the renamed Migration Studio routes and related cockpit APIs to stay coherent, so that review links and navigation never target retired paths.

#### Acceptance Criteria
1. WHEN a user opens Migration Studio THE SYSTEM SHALL use `/dashboard/migration-studio` and redirect review links to `/dashboard/migration-studio/review`.
2. WHEN a user opens a migration review with `repo`, `file`, or `job` query state THE SYSTEM SHALL preserve those parameters without using the retired `/dashboard/migrations` namespace.
3. WHEN the dashboard navigation or command search lists Migration Studio THE SYSTEM SHALL link to `/dashboard/migration-studio`.
4. WHEN legacy migration route files are absent THE SYSTEM SHALL not generate links to them from notifications, map handoffs, automation toasts, or review actions.

### Requirement 12: Profile, Settings, Search, and Uploads
**User Story:** As a developer, I want my profile, settings, search, and uploads to work inside the dark cockpit, so that operational controls stay consistent and user-scoped.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard/profile` THE SYSTEM SHALL provide editable name/bio, read-only email/GitHub identity, avatar crop/upload, telemetry, and integration status.
2. WHEN an authenticated user opens `/dashboard/settings` THE SYSTEM SHALL provide `isolatedContainer`, `autoOpenPRs`, and `strictInvariants` controls with debounced persistence, accepting `strictTypeScript` only as a backward-compatible alias and rejecting retired `themeMode` and `colorAccent` fields.
3. WHEN a user presses Cmd/Ctrl+K or clicks the navbar search THE SYSTEM SHALL open a command dialog backed by user-scoped `/api/search` results.
4. WHEN a profile image is uploaded THE SYSTEM SHALL authorize the UploadThing request and persist only the returned CDN URL for the verified user.
5. WHEN the application renders THE SYSTEM SHALL remain permanently dark with Hyper Crimson tokens, global crimson scrollbars, and standardized `pb-8` dashboard spacing.
6. WHEN a developer edits their profile role THE SYSTEM SHALL persist the role through the canonical User profile field without allowing email or OAuth-bound GitHub identity changes. (Planned: `User` has no `role` column; the profile's "Primary Developer Role" field edits `bio` today.)

The Developer role is an editable profile field, while email and OAuth-bound GitHub identity remain read-only.

### Requirement 13: Agent Studio Swarm
**User Story:** As a modernization lead, I want a persistent Agent Studio swarm, so that I can orchestrate repository audits and migration work through streaming sub-agents without losing conversation state.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard/agent-studio?chatId=<id>` THE SYSTEM SHALL load the owned conversation server-side through `initialChatId` without flashing the welcome screen.
2. WHEN an Agent Studio request is submitted THE SYSTEM SHALL stream through `/api/ai/studio/stream` using `runAutonomousStreamSession` with multi-round continuation over one SSE connection and bounded retry backoff, without an artificial `isStepCount(8)` termination.
3. WHEN multiple operations are requested THE SYSTEM SHALL dispatch the appropriate AST, dependency, migration, and custom sub-agents concurrently and stream each result into dedicated Swarm Tabs.
4. WHEN a sub-agent streams output THE SYSTEM SHALL emit throttled 60ms tab deltas through `createTabStreamer` and render a concise executive briefing below the tabs.
5. WHEN a repository selector tool is confirmed THE SYSTEM SHALL update the existing assistant message in place without creating duplicate user or assistant bubbles.
6. WHEN no tool calls exist THE SYSTEM SHALL hide ThinkingAccordion; WHEN tool calls exist THE SYSTEM SHALL show only tool action logs and never raw reasoning paragraphs.
7. WHEN a stream or chat load fails THE SYSTEM SHALL show an in-place dark-rose retryable error card and keep the textarea available for new input.
8. WHEN the Lead Architect runs THE SYSTEM SHALL let it call tools on every step and round, and SHALL NOT restrict `toolChoice` or stop the turn on a timer.
9. WHEN the model stream reports an error after tools ran THE SYSTEM SHALL continue from their results in the next round; WHEN tabs, tool calls, or text already streamed THE SYSTEM SHALL save them and finish the turn instead of showing the error card; and WHEN the connection drops after the turn was saved THE SYSTEM SHALL show the saved turn.
12. WHEN the Agent Studio connection drops after a 200 response and before `done` THE SYSTEM SHALL keep the partial answer on screen, show a connection-lost box with a countdown below it, check the saved conversation right away and after 3, 6, 12, 24, and 48 seconds, fill the same bubble when the saved turn appears, and show a Retry box below the partial answer when no check finds it.
10. WHEN a sub-agent tab streams THE SYSTEM SHALL send only the characters added since the previous update, a whole tab only when it first appears, finishes, fails, or is rewritten, and a tool call only when it changed.
11. WHEN a dropped connection is recovered from the saved turn THE SYSTEM SHALL update the existing bubble in place without remounting it.

### Requirement 14: Durable Agent Studio Confirmations and Streaming
**User Story:** As an Agent Studio user, I want tool confirmations, streamed swarm output, and notification presentation to survive reloads cleanly, so that the conversational modernization workflow remains coherent during long-running analysis.

#### Acceptance Criteria
1. WHEN a repository selector continuation is submitted THE SYSTEM SHALL persist `interactiveUi.status = submitted`, the selected repository, and the durable assistant message ID, then update the existing assistant row without duplicate bubbles.
2. WHEN a submitted Agent Studio conversation reloads THE SYSTEM SHALL render the full-width Target Repository Selected detail card instead of the pending selector.
3. WHEN sub-agent Markdown begins streaming THE SYSTEM SHALL mount only non-empty tabs, preserve first-stream ordering, cap tabs at ten, and show the pill bar only for multiple active tabs.
4. WHEN `run_codebase_doctor` executes THE SYSTEM SHALL stream a `codebase_doctor` Codebase Architecture tab with diagnostics, topology, health, and next steps.
5. WHEN Mermaid content is loading, rendering, invalid, or shown as source THE SYSTEM SHALL reserve the same fixed 320px viewport and suppress injected Mermaid error DOM.
6. WHEN an assistant is streaming without tool calls THE SYSTEM SHALL show a Thinking shimmer, and WHEN the turn completes without tools THE SYSTEM SHALL hide ThinkingAccordion.
7. WHEN a notification is cleared from the navbar popover THE SYSTEM SHALL preserve its database row and filter it locally using the cutoff and dismissed-ID presentation state.
8. WHEN the notification popover clears items THE SYSTEM SHALL persist presentation state with `graft_popover_cleared_at` and `graft_popover_dismissed_ids` without deleting PostgreSQL history.

### Requirement 15: Shared Grounded Tools and Safe AI Write Boundaries
**User Story:** As a modernization lead, I want shared grounded repository tools and safe AI write boundaries, so that both Agent Studio and Sidebar Archaeologist inspect real code consistently without accidental GitHub writes.

#### Acceptance Criteria
1. WHEN an AI tool reads a repository THE SYSTEM SHALL use user-scoped context, real GitHub files, bounded chunked reads, and grounded source/symbol citations.
2. WHEN a Sidebar Archaeologist request runs THE SYSTEM SHALL expose exactly the eleven shared archaeology/security/sandbox tools, including `apply_security_fix_pr` (which only creates an approval card), and no Studio pipeline, schedule, workspace-search, or `push_to_github_pr` tool.
3. WHEN an Agent Studio request runs THE SYSTEM SHALL expose the eleven shared tools plus nine Studio-only tools, for 20 total operational tools.
4. WHEN an AI GitHub PR push is requested THE SYSTEM SHALL show a pending approval card and route the write through the shared push engine only after the user's server-verified Approve click.
5. WHEN Inngest dispatch, GitHub, Exa, SerpApi, or AI providers fail THE SYSTEM SHALL clean up orphaned jobs where applicable and return sanitized retry-safe errors.

### Requirement 16: Direct Migration Studio Handoffs
**User Story:** As a modernization operator, I want direct handoffs from repository intelligence and notifications to the current Migration Studio, so that review context opens without legacy route fallbacks.

#### Acceptance Criteria

1. WHEN a user selects `Send to Migration` from a Codebase Map node THE SYSTEM SHALL navigate directly to `/dashboard/migration-studio/review?repo=<repoId>&file=<encodedFilePath>`.
2. WHEN a user selects a deprecation finding in Command Search THE SYSTEM SHALL navigate directly to `/dashboard/migration-studio/review?repo=<repoId>&file=<encodedFilePath>`.
3. WHEN the review route receives a missing or unauthorized repository THE SYSTEM SHALL redirect directly to `/dashboard/migration-studio`.
4. WHEN a sweep completes or an Inngest notification is persisted THE SYSTEM SHALL use `/dashboard/migration-studio/review?repo=<id>&job=<id>` for the review action URL.
5. WHEN any current product surface emits a migration handoff THE SYSTEM SHALL not use `/dashboard/map`, `/dashboard/migrations`, or `/dashboard/migrations/review` and SHALL not add a fallback shim.


### Requirement 17: Focused Landing Page
**User Story:** As a visitor, I want a focused landing page with consistent capability cards and a clear next step, so that I can understand Graft's workflows without repeated diff content or broken navigation.

#### Acceptance Criteria

1. WHEN the public landing page renders THE SYSTEM SHALL present the flagship Agent Studio hero, four alternating capability cards, and the upgraded CTA card with the multi-column dark footer, without rendering the redundant ModernizationSlider section.
2. WHEN a visitor uses the landing navbar THE SYSTEM SHALL provide the single-word links Studio, Architecture, Security, Codemods, and Pipeline, mapped to `#simulation`, `#architecture`, `#security`, `#codemods`, and `#pipeline` through hashless smooth scrolling.
3. WHEN the four capability cards render THE SYSTEM SHALL keep each outer container at `h-[580px]` and constrain overflowing content inside an internal `overflow-y-auto scrollbar-thin` region.
4. WHEN the Codebase Map showcase renders THE SYSTEM SHALL use a `w-[38%] min-w-[250px]` right sidebar within the seven-column layout and preserve the graph's proportional space.
5. WHEN the Security Watch showcase action is selected THE SYSTEM SHALL navigate to `/dashboard/vulnerabilities`, not a retired or nonexistent route.
6. WHEN the CTA/footer renders THE SYSTEM SHALL show the `Real AST Code Scanning`, `Isolated E2B Micro-VM Gate`, `Verified File = Pushed File`, and `Human Approval by Default` trust badges, live five-stage engine status, and canonical smooth-scroll/platform links.
