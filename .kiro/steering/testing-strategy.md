---
inclusion: always
---

# Testing and Pull Request Rules

- Run `npx tsc --noEmit` automatically on TypeScript and TSX saves through the verification hook. A failed typecheck blocks the workflow until fixed.
- Run `npx eslint lib/inngest/functions` on durable workflow saves through the `analyzer-integration` hook. ESLint ignores the gitignored local folders `sample/`, `scripts/`, `.npm-cache/`, and `inngest-bin/`.
- `npm run build` must finish without `DYNAMIC_SERVER_USAGE` log noise. Server helpers that wrap `cookies()`, `headers()`, `redirect()`, or `notFound()` in `try/catch` must call `unstable_rethrow()` first in the catch block.
- Validate the implemented public landing page at its three sections (hero, the four alternating showcase cards, and the CTA/footer), including scroll-reactive navbar states, session-aware actions, smooth programmatic navigation, and the absence of hash mutation in navigation controls.
- Validate clean sans-serif typography across headings, inputs, cards, and navigation. Regression checks must reject newly introduced serif font declarations.
- Test `useSession()` with an initial server snapshot, a mount fetch, a window-focus revalidation, loading transitions, sanitized user data, and the `mutate()` refresh function.
- Test the Layer 1 session fast path, five-minute expiry, expired-session invalidation, Layer 2 database fallback, cookie lifecycle, and PBKDF2 verification.
- Test the Prisma pool configuration for Neon SSL detection, ten-connection maximum, 30-second idle timeout, connection timeout, global reuse, and idle-error handling.
- Test login and signup P1000 handling with redacted, user-friendly responses. Never assert or snapshot database credentials, `.env` paths, or raw Prisma error text.
- (Planned, source-codemods Requirement 4) A modernization pull request may not be opened until the target repository's own `tsc --noEmit` exits with code 0 for the generated branch. No code runs the target's typecheck today; the runtime gate is `checkManifestInvariants()` plus the E2B ecosystem check (or the labelled static AST fallback).
- Run unit and regression suites for every AST rule and codemod. Cover unchanged input, expected transformation, unsupported syntax, idempotence, and reversible output. These run during development through `npm test` and the `unit-tests` hook; no push path runs Vitest.
- Execute tests and generated migrations against untrusted target repositories only inside the restricted validation sandbox. Enforce timeouts, resource limits, cleanup, and redacted diagnostics.
- Validate every changed file for syntax, scope, determinism, and absence of secrets before publishing a branch. (Planned: store and validate a unified diff per patch; none is generated today.)
- Keep fixtures small, deterministic, and secret-free. Include representative Pages Router, React 19, Next.js 16, Prisma 7, manifest, and lockfile cases when a rule targets them.
- Record failures with repository, scan, rule, and patch identifiers, but never record credentials or full secret-bearing environment values.
- Typechecking and rule tests are required development-time gates through the Kiro hooks. At runtime, the manifest invariant check and the pre-push sandbox gate are required gates. A failed runtime gate stops automated branch push and pull-request creation.

## Modernization Pipeline Validation

- Test manifest discovery for package.json, requirements.txt, pyproject.toml, Cargo.toml, and go.mod, including missing and malformed manifests.
- Test registry clients with npm, PyPI, crates.io, and Go Proxy fixtures. Verify batches of 15, concurrent requests within a batch, major/minor/patch/current classification, deprecation notices, and measured duration output.
- Validate every modernization stage writes only its own duration, logs, tool calls, status, and stage number to ScanJob state. Verify failures do not overwrite earlier stage logs.
- Test the SSE stream for initial state, changed snapshot de-duplication, final `done`, completed/failed closure, unauthorized access, missing repository ID, and client abort cleanup.
- Test automation route ownership checks, schedule persistence, recurrence encoding, exact time bounds, stage selection locking, and stage-specific duration rendering from each stage's own record.
- Test CustomDropdown portal positioning, flip-up behavior, searchable filtering, autofocus, outside click, Escape, scroll/resize repositioning, option selection, and unmount cleanup.
- Keep AST codemod, sandbox, patch, and pull-request validation gates unchanged. A pipeline UI or simulated stage log is not evidence that a real branch or pull request was created.

## Migration Studio and Notification Validation

- Run `npx tsc --noEmit` before committing Migration Studio, review, API, pipeline, and notification changes.
- Test Migration Studio SSR metrics for PATCHED, PENDING, PR_OPENED, historical ScanJobs, and Unscanned health states.
- Test Split and Unified diff rendering with one shared scroll container, full-file context, syntax token classes, gutter markers, search counts, amber match highlights, and changed-file tree selection.
- Test synthesis ownership, push ownership, branch-head lookup, branch creation, PR creation, finding status updates, ScanJob summary updates, and SUCCESS notification creation with GitHub API fixtures.
- Test E2B success, fallback AST parsing, non-root paths, exit-code logging, cleanup, and failure notification paths.
- Test targeted `scanJobId` SSE authorization, stale RUNNING recovery, snapshot de-duplication, terminal `done`, abort cleanup, and repository-switch isolation.
- Test notification mount fetch, `graft:fetch-notifications` refresh, read/delete/clear actions, unread counts, and no interval polling.

## Migration Studio and PR Validation

- Run `npx tsc --noEmit` and verify zero TypeScript errors for Migration Studio, migration APIs, pipeline clients, and notifications.
- Test SSR metrics and query ownership for `/dashboard/migration-studio` and `/dashboard/migration-studio/review`, including PATCHED/PENDING/PR_OPENED counts and Unscanned health state.
- Test the shared diff scroll container, Split/Unified modes, full-file context, syntax tokens, line gutters, search matches, changed-file tree, collapse tab, and repository/branch footer.
- Test synthesis and push APIs with owned and unauthorized findings/repositories, GitHub branch-head responses, branch creation, PR creation, finding status updates, ScanJob summaries, and SUCCESS notifications.
- Test E2B success/failure/fallback, `/home/user/repo/<path>` and `/home/user/workspace/<path>` paths, cleanup, exit codes, stage logs, and ERROR notifications.
- Test targeted SSE `scanJobId` ownership, stale-job recovery, terminal done events, abort cleanup, and repository switch resets.
- Test NotificationPopover mount/event refresh, unread/read/delete/clear flows, and the absence of interval polling.

## Cockpit Architecture Validation

- Assert that legacy `/dashboard/map`, `/dashboard/migrations`, and `/dashboard/migrations/review` paths are absent from active navigation and that `/dashboard/codebase-map`, `/dashboard/migration-studio`, and `/dashboard/migration-studio/review` resolve through the protected shell.
- Test profile GET/PATCH ownership, read-only email/GitHub identity, avatar upload metadata, crop/upload persistence, and telemetry counts.
- Test settings defaults, boolean validation, 600ms debounced persistence, Reset Defaults, and the three sandbox controls.
- Test command search with Cmd/Ctrl+K, click open, Escape, debounce, repository/finding/navigation results, user isolation, and route selection.
- Test dark-only theme invariants, global six-pixel scrollbars, 32px `pb-8` dashboard spacing, and absence of `next-themes` imports/providers.

## Agent Studio Validation

- Test direct `/dashboard/agent-studio?chatId=<id>` hydration without a welcome-screen flash and verify conversation/message ownership.
- Test Agent Studio SSE event ordering, `runAutonomousStreamSession` multi-round continuation, bounded retry backoff/jitter, text/reasoning/tool deltas, done/error events, continuation updates, and stream abort cleanup.
- Test parallel sub-agent execution, 60ms `createTabStreamer` throttling, live SwarmTabs, Executive Briefing placement, and ThinkingAccordion null behavior when no tools are called.
- Test StudioInput typing during streams, send-button disable state, Shift+Enter, scroll lock, scroll-to-bottom pill, retry-in-place error cards, history rail actions, and in-chat repository selection.
- Test Agent Studio dropped-connection recovery: a reset after a 200 response keeps the partial answer and shows the connection-lost box with a countdown; checks run at 0, 3, 6, 12, 24, and 48 seconds; a new turn recovers only once the last saved message is an assistant message; a continuation recovers only once its saved `thinking.durationSeconds` exceeds the starting `baseDuration`; the saved turn fills the same bubble without remounting it; after six misses the Retry box appears below the partial answer; Send stays disabled for that chat only during recovery; leaving Agent Studio or deleting the chat stops recovery; a server `error` event, a non-200 response, and a draft chat skip recovery. Known gap: this flow has no automated test yet (it lives in the client component).

## Agent Studio Refinement Validation

- Test repository-selector continuation persistence, submitted detail-card reload, durable assistant ID in `done`, selector tool-call stripping, timer hold through confirmation, and same-row merge without duplicate bubbles.
- Test SwarmTabs lazy mounting with empty-to-first-tab transitions, max ten tabs, first-stream ordering, cardless layout, no LIVE text, codebase_doctor tab, and hook-order safety.
- Test Mermaid fixed-height loading/render/source/error states, cache reuse, 150ms debounce, parse failure fallback, DOM error cleanup, and horizontal overflow suppression.
- Test ThinkingAccordion shimmer and null-after-completion behavior, Copy/Read Aloud actions, speech cleanup, sticky input typing, scroll-to-bottom control, and collapsed history pill.
- Test NotificationPopover clear/dismiss behavior without DELETE calls, local cutoff/dismissal filtering after reload, mark-read semantics, user isolation, and preserved full notification history.

## Shared AI and Grounding Validation

- Test both `/api/ai/stream` and `/api/ai/studio/stream` with `runAutonomousStreamSession`, multi-round continuation inside one assistant bubble and SSE connection, bounded retry backoff/jitter, raw 15-turn history, conversation ownership, SSE events, sanitized failures, and abort cleanup.
- Test `repo-file-tools` chunking: 450-line preview threshold, 250-line large-file preview, 350-line range cap, 500-character line cap, 12-file batch cap, and ten-file grounded context cap.
- Test the eleven shared archaeology/security/sandbox tools separately from the nine Studio-only tools and verify Sidebar Archaeologist never receives the Studio-only pipeline, schedule, workspace-search, or `push_to_github_pr` tools (it does receive the approval-card-only `apply_security_fix_pr`).
- Test `createTabStreamer`, inspected-file normalization, path matching, 60ms throttling, `.setFiles()`, `.fail()`, and error-status tab rendering.
- Test grounded prompts reject invented files/symbols, use GFM tables, language-tagged code, quoted Mermaid labels, and raw provider errors remain sanitized.
- Test Shiki lazy highlighting, 250-entry cache, language aliases, shared message actions, multi-file graph/tree highlighting, and explicit-only GitHub push behavior.

## Security Watch and Hydrated Dashboard Validation

- Test VulnerabilityReport ownership, unique repository relation, cascade deletion, status transitions, counters, risk score bounds, JSON package/news payloads, and stale RUNNING recovery.
- Test OSV batch queries, severity normalization, live registry version resolution, safe upgrade/downgrade selection, advisory news limits, source code-impact verdicts, and explicit remediation PR confirmation.
- Test vulnerability scan `after()` behavior, 202 responses, 15-repository cap, repository-specific ownership, detail/apply routes, and GitHub webhook HMAC/event handling.
- Test dashboard SSR initialData, `/api/dashboard` refresh, live pipeline carousel snapshot/idle events, stale job recovery, hydration-safe relative timers, and no active-job database stream when idle.
- Test the pre-code `check_package_vulnerabilities` gate in both AI streams, OSV summaries, chart JSON bar/line/area/pie rendering, and sanitized provider failures.
- Run targeted `npx eslint` checks for security advisor, vulnerability routes, dashboard data, SSE routes, AI tools, Markdown charts, and webhook handlers in addition to `npx tsc --noEmit`.

## Security Watch UX and PR Resilience Validation

- Test `FloatingToast` as a fixed overlay: SUCCESS, ERROR, and INFO palettes, action-aware timeout, dismiss behavior, sanitized internal/external links, and zero document layout shift when a toast appears or disappears.
- Test GitHub 401/403 scope diagnostics, `reconnectRequired`, revoked-token cleanup, organization OAuth restrictions, direct push permission detection, fork creation/reuse, fork-ref initialization polling, cross-repository PR head construction, and redacted failure responses.
- Test security remediation pre-checks against a live manifest fixture and open-PR fixture. Verify already-fixed dependencies and duplicate security PRs return without branch, commit, or PR writes. Verify `apply_security_fix_pr` and `push_to_github_pr` create only a pending approval card and never write to GitHub without a verified Approve click.
- Test Security News Marquee caps at ten cards, separates NEWS from RELEASE_ADVISORY data, pauses on hover, rejects unsafe links, uses safe external-link attributes, and falls back cleanly after image errors.
- Test the three-tier image cascade with OG/Twitter metadata, 2.4-second timeout, 48KB HTML cap, low-resolution thumbnails, Google CDN `=s600` upgrades, ambient framing, and editorial fallback. Include malformed, non-HTTP(S), loopback, and missing-image fixtures.
- Test AI Markdown news blocks with malformed JSON, unsupported card types, safe URL filtering, no more than five NEWS cards, no more than five RELEASE_ADVISORY cards, and independent rendering when one group is empty.
- Test `ecoHintMap` and `newsAliases` so npm, PyPI, crates, and Go queries cannot silently resolve an ambiguous package to the wrong ecosystem. Verify advisory cards and live news remain separately capped.
- Test the AI pre-code vulnerability gate in both stream routes, live security summary injection, explicit confirmation before either GitHub write tool, and sanitized provider failures. Test Sidebar AI’s absolute input overlay for no canvas resize or layout shift.
- Add a regression that detects newly introduced serif declarations in these surfaces and verifies all newly documented external URLs use `target="_blank" rel="noopener noreferrer"` where applicable.

## E2B Pre-Push and Webhook Validation

- Test `runIsolatedSandboxCheck` for Node, TypeScript/TSX, Python, Rust, and Go candidates, bounded commands, exit codes, stdout/stderr, malformed syntax, AST fallback, and immediate E2B teardown.
- Test `verifyAndSelfHealWithE2B` with a first-attempt pass, one and two repair cycles, five-step repair limits, repaired-file replacement, structured `exitCode`/`stderr`/`failedFiles` diagnostics, max-attempt failure, timeout failure, and `finally` cleanup. Verify a failed gate produces no branch, commit, or PR request.
- Test all push vectors through the verifier: Security Watch remediation, AI security-fix, Agent Studio modernization push, Inngest Stage 5, and webhook remediation. Verify repaired content is what reaches the shared GitHub engine.
- Test path traversal, arbitrary command rejection, token-safe diagnostics, bounded clone/command execution, redacted errors, and the no-E2B AST fallback. Treat the fallback as syntax-only and do not count it as full typecheck/test verification.
- Test Stage 3-to-Stage 4 repair continuity, ScanJob stage logs, FAILED status, diagnostic notification, and Stage 5 safety abort after three unsuccessful attempts.
- Test repository-connect webhook registration, duplicate-hook avoidance, event subscriptions, timeout/error handling, authenticated user ownership, secret handling, constant-time HMAC verification, malformed signatures, and production behavior when the webhook secret is absent.
- Test webhook `after()` behavior: HTTP 202 latency, push/Dependabot/vulnerability/ping dispatch, stale report recovery, user-scoped repository resolution, OSV audit execution, and explicit authorization before any automatic remediation PR.
- Test Agent Studio and Sidebar streaming isolation with durable chat keys, regenerated `draftKey` values, per-chat readiness, identity-safe cleanup, clean EOF partial commits, silent AbortError handling, and newer-stream preservation.
- Test continuous assistant identity so stream completion updates an existing message without remounting ThinkingAccordion, SwarmTabs, or Mermaid blocks.
- Test intent-aware reading mode with wheel/touch gesture latching, programmatic-scroll suppression, stationary viewport behavior, 32px bottom unlatching, and a non-flickering Scroll to Bottom button.
- Test Mermaid offscreen sandbox dimensions, `theme: "base"`, FIFO render queue, fallback pass, no 0px viewBox, and fixed source/error states.
- Test ASCII and Unicode table normalization in fenced and raw content, GFM delimiter generation, banner heading extraction, border stripping, safe user-bubble wrapping, and no horizontal overflow.
- Test Graft favicon/site manifest/OG assets and GitHub disconnect cleanup for OAuth credentials, repository state, and webhook removal.

## Scheduled Sweeps and PR Approval Card Validation

- Test `computeNextScanAt` with fixed `now` values for daily, weekly, monthly (day-31 clamping and year rollover), every-N-days catch-up, one-time future/past dates, webhook mode, and positive and negative UTC offsets. Test `deriveUtcOffsetMinutes` and input validation.
- Test that the nightly keeper starts no scans, re-arms only enabled schedules due within 24 hours, re-queues only runs more than ten minutes overdue, and ignores "On Push" repositories. Test that two runs for the same occurrence produce one scan (`already_claimed`).
- Test that connecting a repository saves 12:00:00 AM daily with a UTC `nextScanAt` from the browser offset, and that a manual sweep never changes the saved time.
- Test "On Push" sweeps: only default-branch pushes on enabled repositories dispatch, one ScanJob per commit, redeliveries are ignored, and deleted-branch or zero-SHA pushes are skipped.
- Test `scheduledRepositorySweep` skip paths (`repository_deleted`, `paused`, `superseded`), next-occurrence queuing before pipeline dispatch, and chain end for one-time dates and auto-pause. Verify a delayed event stays `Scheduled` until its `ts` on the Inngest Dev Server.
- Test PR approval cards in both stream routes: card creation without any GitHub write, exact message/card ID matching, 404 for foreign or missing cards, 409 for answered cards, atomic claim under concurrent clicks, decline, `no_longer_needed`, `outdated` base-SHA detection, failed sandbox diagnostics, and receipt persistence when the client aborts.
- Verify `redactInteractiveUiForClient()` removes file contents from SSE events and chat-loading responses, and that reloads show only the receipt for answered cards.

## Pipeline Stage State, Timers, and Dashboard Validation

- Test `getStageStatus()` for every stage record status, a STAGED run (stages 1–4 DONE, stage 5 STAGED), a FAILED run (current stage FAILED, finished stages still DONE), and legacy records with only a `duration` string.
- Test that a stage timer survives a remount, a card-to-full-page switch, and a repository switch: elapsed equals `serverNow - startedAt`, never restarts from zero, and the saved `durationMs` matches the last ticking value within one tick.
- Test the flash fix: after Run, events from the previous run, a stale connection, or another repository are ignored; the EventSource closes on `done` and does not reconnect; a dismissed toast does not return.
- Test that the stream closes on `STAGED`, rejects a foreign `scanJobId`, and recovers only runs with ten minutes of no stage progress.
- Test the Stage 5 `See Code Diff` link on a staged run in both views, `View PR #N` after a push, and that neither view issues a GitHub write.
- Test the PR engine records one `PullRequest` per PR with the correct `source`, links the owned run, moves a STAGED run to COMPLETED, and that a retried Stage 5 step reuses the existing PR.
- Test dashboard counts with duplicate legacy findings, more than 100 runs, STAGED runs, and PR rows; test `buildTimeline()` with positive and negative UTC offsets around midnight; and test the next-run summary with scheduled, paused, and On Push repositories.
- Test the pipeline run cache: switching repositories and between the card and full page renders the cached run on the first frame, a running cached run's timer shows real elapsed time, a failed trigger restores the previous cache entry, a reload starts empty, and the server never reads or writes the cache.
- Test that skeletons appear only while loading, that "No Modernization Runs Found" appears only after a confirmed empty response, and that skeleton and loaded layouts have matching container sizes.
- Test `loadOverviewNewsCards()` returns at most 10 unique NEWS cards for the user only, never advisory cards or another user's cards, and that the overview query never selects `packages`.
- Add a regression that renders each dashboard page's RSC payload and asserts it never contains `githubAccessToken`, `passwordHash`, or the token value; verify `isGithubConnected` drives the navbar and Connect Repos states.
- Assert `/api/auth/session` and the landing page payload contain no `session` row, `sessionToken`, `githubAccessToken`, `settings`, or `githubId`, for signed-in and signed-out visitors.
- Simulate a Prisma P1001 error in each API route and assert the response body and logs contain no hostname or raw message; assert pipeline failure notifications contain no stack trace.
- Test that `getDashboardCockpitData()` node/edge counts match the saved graph lengths and that its queries never select `architectureGraph`, `fileTree`, `originalCode`, `proposedCode`, `packages`, or `advisoryNews`.
- Test that the Connect Repos, Codebase Map grid, and Migration Studio queries never select `architectureGraph`, `fileTree`, finding rows, or `stageLogs`, that `?repo=<id>` still hydrates its saved graph, and that finding counts match `groupBy` totals.

## Last Run Line and Query Hygiene Validation

- Test `formatRunAge()` with fixed timestamps, `formatRunTrigger()` for all four trigger values, `getRunStatusChip()` for every run status, and `pickNewerRun()` for null, older, newer, and equal start times.
- Test that the line is absent for repositories with no runs, that server HTML and the first client render match with no hydration warning, and that the local time appears only after mount.
- Test live updates: Run Sweep shows `just now · Manual · Running` immediately, a finished run updates its chip, a failed trigger restores the previous line, and `?job=<older run>` does not replace the newest run.
- Test `loadLatestRunsByRepository()` returns one row per repository for the user only, and that the dashboard repository table and Awaiting Review queue stay correct when a repository's newest run is older than the 25 recent runs.
- Test that pull request totals, source chips, and per-repository counts stay exact above 500 PRs.
- Test that `resolveRepoContext()` returns `null` for a foreign or invalid `repositoryId` and never loads another repository's graph.
- Test that `/api/modernize/stream` ends with `done` when its run row is deleted and never runs two polling reads at once.
- Assert that the pipeline page, vulnerability detail page, repository PATCH response, PR engine, security-fix paths, and Agent Studio tools never select `architectureGraph` or `fileTree`.

## Unit and Property-Based Tests

- `npm test` runs Vitest (`vitest.config.ts`, `tests/**/*.test.ts`). The `.kiro/hooks/unit-tests.json` hook runs it when `lib/ast/`, `lib/automation/`, or `tests/` files are saved. `tsconfig.json` includes `tests/` so `npx tsc --noEmit` typechecks the tests too.
- Property-based tests use fast-check in `tests/properties.test.ts`: the manifest codemod always yields valid JSON that passes `checkManifestInvariants()`, is idempotent, and never touches packages it was not asked to change; `scanSourceFile()` never throws and reports in-range lines for arbitrary text and finds exactly the generated imports; `toPackageName()` is idempotent (this property found a second real bug: a specifier with whitespace such as `"a /b"` returned `"a "`, which normalized again to `"a"`; `toPackageName()` now rejects whitespace, and the case is a named regression in `tests/source-scanner.test.ts`); `formatRunAge()` is monotonic; daily `computeNextScanAt()` results are in the future, within 24 hours, at the chosen local time for any offset.
- The suites are `tests/last-run-and-schedule.test.ts`, `tests/manifest-edit.test.ts`, `tests/properties.test.ts`, `tests/source-scanner.test.ts`, `tests/health-and-snippet.test.ts`, `tests/autonomous-runner.test.ts`, and `tests/app-url.test.ts`. `tests/app-url.test.ts` covers `isNonPublicHost()` (loopback, private IPv4 ranges, CGNAT, IPv6 loopback/ULA/link-local/mapped, `.local`, `.internal`, single-label names, and public hosts), `resolvePublicAppUrl()` (missing, non-http(s), local hosts refused only in production, origin normalization), and `isStaleGraftHook()` (older-host Graft hooks flagged; the current hook, other tools' hooks, partial event sets, and malformed URLs kept). `tests/health-and-snippet.test.ts` covers `computeHealthScore()` weights, clamping, and explanation, with properties that the score is always an integer in 0–100, deterministic, and never rises when a problem is added; and `applyExactSnippetEdit()` exact-once, ambiguous, unchanged, and syntax-error refusals, with a property that no character outside the edited span changes; plus the exact-pin `updatePackageJsonVersions()` case.
- `tests/autonomous-runner.test.ts` uses the AI SDK `MockLanguageModelV4` to cover `compactWorkingMessages()` (array-shaped tool results shortened with `toolCallId`/`toolName` kept, JSON output serialized, the last six messages untouched, idempotent), the runner throwing `AutonomousStreamError` only when a stream error comes before any text or tool activity, returning partial text after one, and continuing to the next round when a round fails after tools ran; the `AI_ToolChoiceViolationError` regression (a tool call on the final round completes, and no model call ever receives `toolChoice: "none"`); the `upsertById()`/`toSseToolCall()` SSE helpers; and the `tool_delta` encoding, including a fast-check property that after every append, rewrite, and the final tab the client's Markdown equals the server's, and that unchanged tool calls and empty updates send nothing.
- These tests are a development-time gate run by `npm test` and the hook. No push path runs Vitest.
- When a property fails, keep its minimal counterexample as a named regression unit test (for example, a package declared in both `dependencies` and `devDependencies`).
## Repository-Scoped Sidebar Conversation Validation

- Test that `GET /api/ai/chats` without `repositoryId` returns 400, and with it returns only the caller's conversations for that repository.
- Test that `GET /api/ai/chats/[id]` returns 404 for a chat from another repository or user, and that `/api/ai/stream` rejects a foreign `repositoryId` and a `conversationId` from another repository without creating rows.
- Test that switching repositories in the Codebase Map never shows a cached chat from the previous repository, and that a foreign `?chatId=` shows "No conversation found" with Start new chat.
- Test that deleting a repository cascades to its sidebar conversations and messages.