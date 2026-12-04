# Implementation Plan

## Overview

Implementation plan for Graft's modernization workflow: durable Inngest orchestration, the five-stage pipeline, Migration Studio review, Agent Studio, and the shared pull-request engine. Checked tasks are built; unchecked tasks are the roadmap.

## Tasks

- [x] 1. Implement the user-scoped migration workflow boundary.
  - [x] 1.1 Link modernization events and findings to the user and repository models.
  - [x] 1.2 Keep migration review metadata available through `originalCode` and `proposedCode`.
- [x] 2. Register the Inngest orchestration workflows.
  - [x] 2.1 Register `ingestRepository` for repository ingestion. (Retired in 21.1.)
  - [x] 2.2 Register `scanAstDeprecations` for deprecation findings. (Retired in 21.1.)
  - [x] 2.3 Register `nightlyModernizationCron` at `0 0 * * *`.
  - [x] 2.4 Register `verifyPullRequest` for PR verification events.
- [x] 3. Implement the user-facing modernization experience.
  - [x] 3.1 Ship the focused three-part landing page with the flagship Agent Studio hero, four alternating capability cards, and upgraded CTA/footer.
  - [x] 3.2 Ship uniform `h-[580px]` capability showcases with internal scrolling, trust badges, live engine status, and canonical capability links.
  - [x] 3.3 Ship the dashboard cockpit route and session-aware CTAs.
- [x] 4. Implement session and database foundations used by migration workflows.
  - [x] 4.1 Provide dual-layer session verification with a five-minute cache and PostgreSQL validation.
  - [x] 4.2 Provide Prisma 7 adapter configuration and cascade user relations.
  - [x] 4.3 Provide signup, login, logout, and session API boundaries.
- [ ] 5. Implement the AST codemod recipe registry.
  - [ ] 5.1 Dispatch approved finding rules to syntax-aware recipes. (Rules detect and flag code findings; no syntax-aware recipe rewrites them yet. The only automatic codemod is the structural package.json edit; a user-approved AI snippet for a source finding is applied by the strict exact-once `applyExactSnippetEdit()` with a parse check, which is not an AST recipe.)
  - [x] 5.2 Refuse unsupported or ambiguous syntax safely. (The manifest codemod skips constraints that are not a plain version and invalid JSON.)
- [ ] 6. Implement deterministic patch generation.
  - [ ] 6.1 Generate scoped reversible unified diffs. (The manifest edit is deterministic and checked by invariants; unified diffs are not generated.)
  - [ ] 6.2 Persist source fingerprints, rule IDs, and tool versions. (Rule IDs and the parser version appear in stage logs but are not stored on findings.)
- [ ] 7. Implement isolated verification and authorized GitHub integration.
  - [ ] 7.1 Run syntax, unit, regression, and typecheck gates in a sandbox. (Stage 4 runs the manifest invariant check and the E2B syntax check on the exact changed files; running the target repository's typecheck and tests is open.)
  - [x] 7.2 Redact diagnostics and clean up sandbox workspaces.
  - [x] 7.3 Push an authorized branch and open the pull request. (Retried Stage 5 runs and security fixes reuse or skip an existing PR; general branch/PR reconciliation is open. Found by spec-auditor.)
  - [ ] 7.4 Add rollback metadata and branch cleanup.

- [x] 8. Harden migration runtime entry points.
  - [x] 8.1 Configure the Neon-aware Prisma pool lifecycle and idle-error handling.
  - [x] 8.2 Optimize the five-minute Layer 1 session cache fast path.
  - [x] 8.3 Add reactive `useSession()` hydration and focus revalidation to landing actions.
  - [x] 8.4 Add clear P1000 handling to login and signup boundaries.

- [x] 9. Implement the dashboard migration-operations shell.
  - [x] 9.1 Add the persistent 250px sidebar with Workspace and Manage navigation.
  - [x] 9.2 Add the 64px frosted command navbar with command search, notifications, and GitHub connection state.
  - [x] 9.3 Add the full-width health, repository, deprecation, nightly sweep, and verified PR telemetry cockpit.
  - [x] 9.4 Remove the right sidebar, AI chat inputs, model badges, and Neon/Inngest header badges.

- [x] 10. Implement the Migration Studio and PR Diff Studio.
  - [x] 10.1 Add protected `/dashboard/migration-studio` SSR metrics for PATCHED, PENDING, PR_OPENED, ScanJobs, and health.
  - [x] 10.2 Add protected `/dashboard/migration-studio/review` with `repo`, `file`, and `job` query state.
  - [x] 10.3 Add synchronized Split/Unified full-file diff views with syntax coloring, gutters, search, and match highlighting.
  - [x] 10.4 Add the corner-attached Changed Files explorer with nested overflow, collapse tab, and Repository/Branch footer.
  - [x] 10.5 Add authenticated Vertex snippet synthesis and GitHub branch/PR push APIs. (package.json findings use the structural edit. Source-file findings are applied by `applyExactSnippetEdit()` in `lib/ast/snippet-edit.ts`: the original snippet must occur exactly once, every other character stays identical, and JS/TS results that add syntax errors are refused. This is still not an AST codemod; see the source-codemods spec. Found by spec-auditor.)
- [x] 11. Implement pipeline streaming, E2B verification, and notification refresh.
  - [x] 11.1 Update stages 1–5 with immediate RUNNING state, per-stage logs, tool calls, and durations.
  - [x] 11.2 Add E2B micro-VM verification (candidates under `/home/user/repo/<path>` or `/home/user/workspace/<path>`) with AST fallback.
  - [x] 11.3 Add targeted `scanJobId` SSE, stale RUNNING recovery, repository-switch isolation, and active-stage elapsed time.
  - [x] 11.4 Add SUCCESS/ERROR Notification persistence and user-scoped notification API operations. (A sandbox rejection creates a WARNING notification.)
  - [x] 11.5 Add zero-polling `graft:fetch-notifications` refresh and completion/error toasts.

- [x] 12. Implement Agent Studio and autonomous swarm orchestration.
  - [x] 12.1 Add protected `/dashboard/agent-studio` with `?chatId=<id>` server hydration and parent shell placement.
  - [x] 12.2 Add AgentStudioConversation and AgentStudioMessage persistence with user-owned chat history.
  - [x] 12.3 Add Vertex AI SSE streaming through `runAutonomousStreamSession` with multi-round continuation, `withAiRetry`/`streamTextWithRetry`, and abort-aware persistence.
  - [x] 12.4 Add the 20 operational tools, parallel sub-agent dispatch, sandbox verification, and 60ms `createTabStreamer` deltas.
  - [x] 12.5 Add SwarmTabs, Executive Briefing, tool-only ThinkingAccordion, and in-chat repository selection.
  - [x] 12.6 Add local scroll lock, scroll-to-bottom pill, typeable textarea, history rail, dark-rose retry, and same-bubble continuation behavior.

- [x] 13. Refine Agent Studio continuation, autonomous streaming, sidebar lifecycle, settings enforcement, swarm presentation, Mermaid rendering, and notification presentation.
  - [x] 13.1 Persist submitted repository selector state and merge continuations into the same assistant message after reload.
  - [x] 13.2 Render cardless lazy SwarmTabs with a maximum of 10 tabs and a streamed `codebase_doctor` architecture tab.
  - [x] 13.3 Stabilize Mermaid loading/render/source/error states at fixed 320px height with cache, debounce, and DOM-error suppression.
  - [x] 13.4 Add Thinking shimmer, tool-only accordion behavior, Copy/Read Aloud assistant actions, local scroll controls, and collapsed history pill.
  - [x] 13.5 Make notification popover clear/dismiss presentation-only with local cutoff and dismissed-ID persistence.
  - [x] 13.6 Implement autonomous continuation through `runAutonomousStreamSession` with bounded exponential-backoff/jitter retry helpers across the AI stream and sub-agent calls.
  - [x] 13.7 Harden AI Archaeologist sidebar lifecycle with `loadedTargetRef`, monotonic `loadSeqRef`, URL-match guards, synchronous reload loading state, and Option C graph-selection reset.
  - [x] 13.8 Remove settings ghost fields and wire `isolatedContainer`, `autoOpenPRs`, and `strictInvariants` through settings validation and Stage 4/5 pipeline behavior.
  - [x] 13.9 Harden the autonomous runner: compact array-shaped tool results, handle `fullStream` error parts (keep partial text, continue after tool activity, fail only with no output), export `maxDuration = 300`, pass `req.signal`, send 15-second `: ping` keep-alives, and stream single-tab `tool_delta` events in both AI routes and clients (`tests/autonomous-runner.test.ts`).
  - [x] 13.10 Fix long Agent Studio turns ending on the Retry card: remove every `toolChoice` restriction and time-based stop from the runner (`AI_ToolChoiceViolationError` regression test), save streamed tabs and tool calls on a late failure, stop reading at `done`, and show the saved turn after a dropped connection.
  - [x] 13.11 Shrink the AI streams for slow connections: `tool_delta` sends only appended tab text (`createToolDeltaEncoder()`/`applyToolDelta()`, property-tested round trip) and a tool call only when it changed, in both AI routes and clients; recovery merges the saved turn into the existing Studio bubble without remounting it.
  - [x] 13.12 Wait for the saved turn after a dropped Agent Studio connection: keep the partial answer, show the connection-lost box with a countdown, check `/api/ai/studio/chats/<id>` at 0, 3, 6, 12, 24, and 48 seconds (continuations matched by a raised `thinking.durationSeconds`), fill the same bubble when found, and show the Retry box below the partial answer after six misses (`components/agent-studio/agent-studio-view.tsx`; no automated test yet).

- [x] 14. Implement shared grounded AI tools, rendering parity, and safe write boundaries.
  - [x] 14.1 Add chunked real GitHub file listing, search, parallel reads, and grounded sub-agent context.
  - [x] 14.2 Split eleven shared archaeology/security/sandbox tools from nine Agent Studio-only tools for 20 total Studio tools.
  - [x] 14.3 Add grounded citation/formatting rules and raw 15-turn conversation history.
  - [x] 14.4 Extract `createTabStreamer`, `normalizeInspectedFiles`, and `isFilePathMatch` with file tracking and error states.
  - [x] 14.5 Add Shiki Tokyo Night highlighting, shared Copy/Speak actions, and parallel graph/tree inspection highlights.
  - [x] 14.6 Add shared GitHub blob/tree/commit/PR push engine with explicit-only push permission and sanitized failures.
  - [x] 14.7 Add workspace search, code/general/docs/news web modes, and sanitized provider/worker errors.


- [x] 15. Close the Stage 3-to-Stage 4 self-healing and pre-push safety loop.
  - [x] 15.1 Wire the Stage 3 AI Codemod Synthesizer candidate into Stage 4 isolated verification through one bounded E2B micro-VM session.
  - [x] 15.2 Add up to three verification attempts with up to five Gemini repair steps per retry and preserve repaired candidate files.
  - [x] 15.3 Add the Stage 5 safety abort gate that halts PR dispatch when Stage 4 verification fails.
  - [x] 15.4 Add actionable `exitCode`, `stderr`, `stdout`, and `failedFiles` diagnostics to the push engine. (Pipeline failure notifications carry stderr only. Found by spec-auditor.)
  - [x] 15.5 Add immediate sandbox teardown and the in-memory TypeScript AST fallback when E2B is unavailable.
  - [x] 15.6 Replace generic Sparkles icons with developer-native Bot and Workflow iconography in the updated cockpit surfaces.


- [x] 16. Calibrate landing showcases, the five-link power navbar, and the modern dark footer.
  - [x] 16.1 Standardize `h-[580px]` outer height and internal `overflow-y-auto scrollbar-thin` containers across all four alternating showcase cards.
  - [x] 16.2 Implement the five single-word navbar power links: Studio, Architecture, Security, Codemods, and Pipeline, with hashless smooth scrolling to `#simulation`, `#architecture`, `#security`, `#codemods`, and `#pipeline`.
  - [x] 16.3 Rebalance the Codebase Map showcase sidebar to `w-[38%] min-w-[250px]` inside the seven-column layout.
  - [x] 16.4 Update the Security Watch showcase action to the canonical `/dashboard/vulnerabilities` route.
  - [x] 16.5 Replace the redundant before/after slider with the high-conversion CTA card and multi-column dark footer, including live engine status and the trust verification badges. (The badge reads `Human Approval by Default` because Auto-Open PRs is off by default; the E2B gate falls back to a static check without `E2B_API_KEY`.)
  - [x] 16.6 Keep Agent Studio showcase workspace and sidebar copy left-aligned and remove redundant copy/speak actions from the autonomous loop tab.

- [x] 17. Package Kiroween 2026 production and hackathon delivery.
  - [x] 17.1 Consolidate the official Graft brand identity with high-resolution `logo.png`, `logo.svg`, and `og-image.png` assets.
  - [x] 17.2 Add the repository-root MIT `LICENSE` for hackathon and open-source eligibility.
  - [x] 17.3 Document the Kiro IDE engineering story, Spec-Driven Development, and five-stage modernization pipeline in `README.md`.
  - [x] 17.4 Verify the production route inventory and zero-error Next.js 16 App Router build target across 41 routes.

- [x] 18. Require a human click for every AI-initiated Pull Request.
  - [x] 18.1 Change `push_to_github_pr` to build a plan with base-file blob SHAs (max 12 files, 400 KB) and emit a `pr_confirmation` card instead of writing.
  - [x] 18.2 Execute approved cards on the server with outdated-file detection, the E2B gate, and the shared PR engine, then continue the same assistant bubble with a server-written result.
  - [x] 18.3 Clear answered cards from carried tool calls, persist receipts immediately, reject replays with HTTP 409, and redact file contents from client payloads.
  - [x] 18.4 Fix the repo-selector continuation filter so the answered selector's tool row is actually removed.
- [x] 19. Track pipeline state per stage with server-anchored timers and pull-request records.
  - [x] 19.1 Read each stage's status from its own `stageLogs` record and show STAGED with a See Code Diff link to the review page.
  - [x] 19.2 Save each stage's `startedAt` and `durationMs` on the server and count every live timer from that saved start time.
  - [x] 19.3 Isolate runs per repository in `use-pipeline-run`, close the stream on `done`, and cache runs in memory per browser tab.
  - [x] 19.4 Record every opened pull request in `PullRequest` and route Stage 5 auto-PRs through the shared PR engine.
- [x] 20. Harden data loading and browser-facing data.
  - [x] 20.1 Load only displayed fields on the dashboard, connect, map, migration, and Security Watch pages, with matching loading skeletons.
  - [x] 20.2 Send only `toClientSession()` and `toClientSafeUser()` data to the browser; never the session row or GitHub token.
  - [x] 20.3 Return fixed error messages from API routes and log only the error class and code.
- [x] 21. Remove dead workflows, add the "Last run" line, and load only used columns.
  - [x] 21.1 Remove `ingestRepository`, `scanAstDeprecations`, and their `repository/ingest` and `ast/scan.trigger` events. Nothing sent them; Stage 2 of the pipeline produces findings.
  - [x] 21.2 Show each repository's newest run (start time, age, trigger, status) on the automations overview and pipeline pages, hydration-safe and live for the repository on screen.
  - [x] 21.3 Replace bare Prisma reads with explicit selects across most pages, SSE streams, API routes, AI tools, and the PR and security engines. (Open: GET `/api/repositories`, `/api/modernize/trigger`, `/api/migrations/synthesize`, and the pipeline's `fetch-repository-context` step still load `architectureGraph`/`fileTree`. Found by spec-auditor.)
  - [x] 21.4 Load 25 recent runs on the dashboard, read each repository's newest run with `DISTINCT ON`, and count pull requests with `groupBy`.
  - [x] 21.5 Cache `getVerifiedSession()` per render, close the run stream when its row disappears, and skip overlapping poll ticks.
- [x] 22. Make the pipeline's middle stages real.
  - [x] 22.1 Stage 2 parses the repository's JS/TS files with the TypeScript compiler API, flags `ReactDOM.render`, `next/router` in `app/`, and `new Buffer()`, and records each upgraded package's import blast radius.
  - [x] 22.2 Stage 3 builds the real updated package.json with a structural JSON edit, and Gemini writes upgrade notes grounded in the importing files.
  - [x] 22.3 Stage 4 checks manifest invariants and verifies the exact changed files; Stage 5 pushes those same files.
  - [x] 22.4 Add Vitest unit tests and fast-check property tests, plus a Kiro hook that runs them on save.
  - [x] 22.5 Save a staged run's PR title and description on `step5` and reuse them for the Migration Studio Approve push, so an approved PR carries the version table, blast radius, Gemini upgrade notes, and verification results.
  - [x] 22.6 After an approved push, replace the staged Stage 5 log lines with the approval and the opened PR, and show `View PR #N` on the Dashboard pipeline carousel.
- [x] 23. Make scan state honest and pipeline dispatch safe.
  - [x] 23.1 Compute the health score deterministically with `computeHealthScore()` in `lib/automation/health-score.ts`; Gemini writes only a one-sentence summary.
  - [x] 23.2 Write `lastScanAt` (and the health score) only from Stage 2 after it read the real source tree, and show `Unscanned` instead of the default score for unscanned repositories on the automations overview, the map route, and the Agent Studio repository selector.
  - [x] 23.3 Remove the `generateCleanSamplePaths()` sample-path fallback so an unreadable tree gives an empty graph, and whitelist injected finding paths.
  - [x] 23.4 Write `outdatedDepsCount` and `deprecatedApisCount` on every Stage 2 run.
  - [x] 23.5 Apply source findings with the strict exact-once `applyExactSnippetEdit()` and edit Security Watch `package.json` files with `updatePackageJsonVersions()` (exact pin for downgrades).
  - [x] 23.6 Run `modernizeRepository` with per-repository concurrency and send `run-<scanJobId>` idempotency keys from the manual trigger and Agent Studio dispatch.
  - [x] 23.7 Route `/api/vulnerabilities/[repoId]/apply` through the live `applySecurityFixesWithPreCheck()`, which no longer falls back to another repository when a supplied ID or name doesn't match.
  - [x] 23.8 Block AI file reads of dotfiles, environment files, and private keys (`isSensitiveRepoPath()` in `lib/github/repo-file-tools.ts`), and return only the ID in the duplicate-import 409 response.

## Notes

- Checked tasks are built and kept as an implementation record. Unchecked tasks are open roadmap work; a note in parentheses says how much of each exists today.
- The dependency graph runs one wave per top-level task: its sub-tasks are independent, and each top-level task follows the previous one.
- The steering files in `.kiro/steering/` are the source of truth for current behavior; update them in the same change as any task here.

## Task Dependency Graph

```json
{
  "waves": [
    {
      "id": 0,
      "tasks": [
        "1.1",
        "1.2"
      ]
    },
    {
      "id": 1,
      "tasks": [
        "2.1",
        "2.2",
        "2.3",
        "2.4"
      ]
    },
    {
      "id": 2,
      "tasks": [
        "3.1",
        "3.2",
        "3.3"
      ]
    },
    {
      "id": 3,
      "tasks": [
        "4.1",
        "4.2",
        "4.3"
      ]
    },
    {
      "id": 4,
      "tasks": [
        "5.1",
        "5.2"
      ]
    },
    {
      "id": 5,
      "tasks": [
        "6.1",
        "6.2"
      ]
    },
    {
      "id": 6,
      "tasks": [
        "7.1",
        "7.2",
        "7.3",
        "7.4"
      ]
    },
    {
      "id": 7,
      "tasks": [
        "8.1",
        "8.2",
        "8.3",
        "8.4"
      ]
    },
    {
      "id": 8,
      "tasks": [
        "9.1",
        "9.2",
        "9.3",
        "9.4"
      ]
    },
    {
      "id": 9,
      "tasks": [
        "10.1",
        "10.2",
        "10.3",
        "10.4",
        "10.5"
      ]
    },
    {
      "id": 10,
      "tasks": [
        "11.1",
        "11.2",
        "11.3",
        "11.4",
        "11.5"
      ]
    },
    {
      "id": 11,
      "tasks": [
        "12.1",
        "12.2",
        "12.3",
        "12.4",
        "12.5",
        "12.6"
      ]
    },
    {
      "id": 12,
      "tasks": [
        "13.1",
        "13.2",
        "13.3",
        "13.4",
        "13.5",
        "13.6",
        "13.7",
        "13.8"
      ]
    },
    {
      "id": 13,
      "tasks": [
        "14.1",
        "14.2",
        "14.3",
        "14.4",
        "14.5",
        "14.6",
        "14.7"
      ]
    },
    {
      "id": 14,
      "tasks": [
        "15.1",
        "15.2",
        "15.3",
        "15.4",
        "15.5",
        "15.6"
      ]
    },
    {
      "id": 15,
      "tasks": [
        "16.1",
        "16.2",
        "16.3",
        "16.4",
        "16.5",
        "16.6"
      ]
    },
    {
      "id": 16,
      "tasks": [
        "17.1",
        "17.2",
        "17.3",
        "17.4"
      ]
    },
    {
      "id": 17,
      "tasks": [
        "18.1",
        "18.2",
        "18.3",
        "18.4"
      ]
    },
    {
      "id": 18,
      "tasks": [
        "19.1",
        "19.2",
        "19.3",
        "19.4"
      ]
    },
    {
      "id": 19,
      "tasks": [
        "20.1",
        "20.2",
        "20.3"
      ]
    },
    {
      "id": 20,
      "tasks": [
        "21.1",
        "21.2",
        "21.3",
        "21.4",
        "21.5"
      ]
    },
    {
      "id": 21,
      "tasks": [
        "22.1",
        "22.2",
        "22.3",
        "22.4",
        "22.5",
        "22.6"
      ]
    },
    {
      "id": 22,
      "tasks": [
        "23.1",
        "23.2",
        "23.3",
        "23.4",
        "23.5",
        "23.6",
        "23.7",
        "23.8"
      ]
    }
  ]
}
```
