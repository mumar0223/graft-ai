# Design Document

## Overview

Code Migration coordinates Graft's implemented modernization workflow boundaries and product shell. The current codebase registers four Inngest functions: `modernizeRepository` (the five-stage pipeline), `scheduledRepositorySweep`, the `nightlyModernizationCron` schedule keeper, and `verifyPullRequest`. It also provides dual-layer sessions, Prisma 7 user relations, the protected dashboard cockpit, and a focused three-part Hyper Crimson landing experience: the flagship Agent Studio hero, four alternating capability cards, and the upgraded CTA card with the multi-column dark footer. The durable five-stage pipeline (dependency and OSV audit; TypeScript-AST source scan, deterministic health, and graph; structural package.json edit with Gemini upgrade notes; manifest invariant check plus E2B or static AST verification; and STAGED review or PR generation), staged review in Migration Studio, and authorized pull requests through the shared PR engine are implemented. AST recipes for source code are planned (`.kiro/specs/source-codemods`).

## Architecture

Graft is a Next.js 16 App Router application with server-side session verification, a Prisma 7 PostgreSQL data layer, and Inngest durable workflows. A sweep starts from a repository's own delayed schedule event, a signed default-branch push webhook, a manual trigger, or Agent Studio. It runs the five-stage pipeline, and each stage writes its own record on the user-owned `ScanJob`. Progress reaches the cockpit over SSE. GitHub writes go only through the shared PR engine after the pre-push gate passes.

```mermaid
flowchart LR
    T["Schedule event / push webhook / manual / Agent Studio"] --> ING["Inngest modernizeRepository"]
    ING --> S1["1. Dependency Sentinel"] --> S2["2. AST Archaeologist and Doctor"] --> S3["3. Codemod Synthesizer"] --> S4["4. Sandbox Verification"] --> S5["5. PR Generation"]
    S5 -->|"Auto-Open PRs on"| ENG["Shared PR engine"]
    S5 -->|"Auto-Open PRs off"| STG["STAGED for review"]
    STG --> MS["Migration Studio review"] -->|"Approve and Push"| ENG
    ENG --> GH["GitHub branch and PR"]
    ENG --> PR[("PullRequest records")]
    ING --> DB[("ScanJob stage records")]
    DB -->|"SSE /api/modernize/stream"| UI["Automations and dashboard views"]
```

- Every query is scoped to the verified `userId`; a scan job ID alone never returns another user's run.
- A failed Stage 4 or engine verification blocks every branch, commit, and pull request.
- Secrets stay on the server; clients receive only `toClientSession()` and `toClientSafeUser()` data.
- Errors are stored and shown as fixed messages; logs record only the error class and code.

## Components and Interfaces

### Nightly Dispatcher

Every repository has exactly one schedule (default: daily at 12:00 AM in the user's local time, stored as a UTC instant in `nextScanAt`) and its own delayed `repository/scheduled.sweep` event, handled by `scheduledRepositorySweep`. The registered `nightlyModernizationCron` (`0 0 * * *`) is the schedule keeper: it starts no scans itself and only re-arms the next 24 hours of alarms and re-queues overdue ones. Webhook-mode repositories sweep on each push to the default branch.

### Registered Workflow Functions

- `modernizeRepository` runs the five-stage pipeline for `repo/modernize.requested` with `concurrency: { key: "event.data.repositoryId", limit: 1 }`. Every sender sets an idempotency `id` (`run-<scanJobId>` for the manual trigger and Agent Studio, `sched-run-…` for scheduled sweeps, `push-…` for On Push). Stage 2 scans the real repository structure and persists user-owned deprecation findings with `originalCode` and `proposedCode` (null for flag-only rule hits).
- `nightlyModernizationCron` re-arms the next 24 hours of schedule alarms and re-queues overdue ones. It starts no scans itself.
- `scheduledRepositorySweep` runs one repository's scheduled occurrence from its delayed `repository/scheduled.sweep` event.
- `verifyPullRequest` is registered for `pr/verify` events and reports the persisted Stage 4 receipt.
- The earlier `ingestRepository` and `scanAstDeprecations` functions were removed. Nothing in the app sent their `repository/ingest` event, `scanAstDeprecations` saved two hardcoded sample findings, and `ingestRepository` assigned unknown repositories to an arbitrary user. Stage 2 of the pipeline is the only finding producer.

### AST Recipe Registry

The planned registry maps finding rule IDs to Babel or TypeScript Compiler API recipes. A recipe receives a revision-pinned source file and approved finding context, then returns transformed syntax or a safe refusal. Regex replacement is prohibited. Today no recipe exists: `package.json` is edited by `updatePackageJsonVersions()`, and a user-approved source snippet is applied by `applyExactSnippetEdit()` (exact-once match, every other character unchanged, refused if JS/TS syntax errors increase).

### Verification Sandbox

Stage 4 runs `checkManifestInvariants()` on the exact Stage 3 files, then `verifyAndSelfHealWithE2B()` in an E2B micro-VM (Node/TypeScript parse, Python `compile()`, `cargo check`, or `go vet`) or `runStaticAstCheck()` when `isolatedContainer` is off. It applies timeouts, cleanup, and diagnostic redaction. Planned: run the target repository's own unit and regression suites and `tsc --noEmit` (source-codemods Requirement 4).

### GitHub Branch and Pull Request Adapter

`pushGitHubMigrationPr()` in `lib/github/push-pr.ts` verifies repository authorization and token scope, reads the default branch head, re-runs the pre-push gate on the exact files, creates the branch, commit, and pull request (or a fork-based PR), and records a `PullRequest` row. A retried Stage 5 reuses the run's existing PR. Planned: general branch and PR reconciliation, rollback metadata, and branch cleanup.

### Product and Session Interfaces

The public landing page passes `getVerifiedSession()` into `LandingNavbar`, which exposes authenticated dashboard navigation or guest sign-in/get-started actions. The auth pages and API endpoints establish the `graft_session_token` session used by the protected dashboard.

### Interfaces

```text
ModernizationEvents {
  repo/modernize.requested       // id: run-<scanJobId> | sched-run-… | push-…
  repository/scheduled.sweep     // id: sched-<repositoryId>-<ms>
  modernization/patch.generate   // typed in lib/inngest/client.ts; no function handles it
  pr/verify
}

MigrationJob {
  userId: string
  repositoryId: string
  scanJobId: string
  findingIds: string[]
  sourceRevision: string
  idempotencyKey: string
}

ValidationResult {               // planned shape; Stage 4 stores passed, attempts,
  syntaxPassed: boolean          // maxAttempts, mode, verifiedFiles, and
  testsPassed: boolean           // exitCode/stderr/failedFiles diagnostics today
  typecheckPassed: boolean
  diagnostics: string[]
}
```

`MigrationJob.findingIds`, `sourceRevision`, and `ValidationResult.testsPassed`/`typecheckPassed` are planned fields; they are not stored today.

## Data Models

- `User` owns the repository, scan, finding, and migration access boundary.
- `Repository` identifies the monitored target and belongs to one user.
- `ScanJob` transitions through `QUEUED`, `RUNNING`, and then `COMPLETED` (PR opened), `STAGED` (verified, waiting for review), or `FAILED`, and belongs to one user and repository.
- `DeprecationFinding` belongs to one user and repository, optionally references a scan job, and stores `originalCode` and `proposedCode`.
- Future patch metadata stores source revision, finding IDs, rule IDs, fingerprints, tool versions, unified diff, and reversibility information.
- Future validation metadata stores syntax, test, typecheck, sandbox, and redacted diagnostic outcomes.

## Correctness Properties

### Property 1: Session-Aware CTA Routing

A product CTA routes authenticated users to `/dashboard` and guests to `/signup`.

**Validates: Requirements 5.1**

### Property 2: Hashless Landing Navigation

Landing navigation scrolls programmatically without adding a hash fragment to the browser URL.

**Validates: Requirements 5.1**

### Property 3: Approved Patch Scope

A patch changes only files and findings approved for the migration job.

**Validates: Requirements 1.2**

### Property 4: Deterministic Patch Identity

Applying a migration to the same revision with the same rule and tool version produces the same patch identity and unified diff. (Planned for stored patches; today the `package.json` edit is deterministic and covered by fast-check properties.)

**Validates: Requirements 1.2**

### Property 5: Failed Gate Blocks GitHub Writes

A failed validation gate cannot create or update a branch or pull request.

**Validates: Requirements 3.2**

### Property 6: Authorized Writes Only

Every branch and pull-request write is authorized for the verified user and target repository.

**Validates: Requirements 2.3, 3.3**

### Property 7: Retry Reconciliation

Retrying a migration reconciles the same job, branch, commit, and pull request instead of duplicating them.

**Validates: Requirements 2.2**

## Error Handling

Unsupported syntax yields a review-required refusal and leaves the source unchanged. A manifest invariant or sandbox verification failure marks the job `FAILED`, persists only redacted diagnostics, creates a WARNING notification, and prevents branch publication. A PR engine failure after a passing Stage 4 leaves the run `STAGED` with the sanitized reason. GitHub authorization failures stop before writes. Network and transient database failures may retry with the same idempotency key. Sandboxed workspaces and temporary credentials are cleaned up on every path.

## Testing Strategy

Test the three landing sections, flagship Agent Studio hero, four alternating capability cards, upgraded CTA/footer, navbar thresholds, exact 1% scroll-state dimensions, clean sans-serif typography, session-aware links, and no-hash URL behavior. Test uniform `h-[580px]` showcase height, internal overflow containers, Codebase Map proportional sidebar sizing, canonical Security Watch routing, trust badges, live engine status, and left-aligned Agent Studio showcase copy. Test the auth endpoints and dual-layer session lifecycle. Test AST recipes with unchanged, expected, unsupported, ambiguous, idempotent, and reversible fixtures. Test patch determinism, sandbox limits, secret redaction, failed validation gates, and authorized GitHub adapters as those future components are implemented.

## State Machine

```mermaid
stateDiagram-v2
    [*] --> QUEUED
    QUEUED --> RUNNING: one run per repository (concurrency key)
    RUNNING --> STAGED: verified, autoOpenPRs off or PR engine failed
    RUNNING --> COMPLETED: verified and PR opened
    RUNNING --> FAILED: invariant or sandbox failure, or 10 min without stage progress
    STAGED --> COMPLETED: PR opened from Migration Studio for this run
    COMPLETED --> COMPLETED: retried Stage 5 reuses the existing PR
```

## Scheduled Sweep Sequence

```mermaid
sequenceDiagram
    participant Alarm as Inngest Delayed Event
    participant Dispatcher as scheduledRepositorySweep
    participant Prisma
    participant Worker as modernizeRepository
    participant Sandbox as E2B or static AST check
    participant Engine as pushGitHubMigrationPr
    participant GitHub

    Alarm->>Dispatcher: repository/scheduled.sweep at the saved UTC time
    Dispatcher->>Prisma: Validate and claim this occurrence, queue the next one
    Dispatcher->>Worker: repo/modernize.requested (id sched-run-…)
    Worker->>Prisma: ScanJob RUNNING
    Worker->>Worker: Stage 1 manifest drift + OSV audit
    Worker->>Prisma: Stage 2 AST scan, findings, counters, health + lastScanAt, graph
    Worker->>Worker: Stage 3 updatePackageJsonVersions() + Gemini upgrade notes
    Worker->>Worker: Stage 4 checkManifestInvariants()
    Worker->>Sandbox: Verify the exact Stage 3 files
    alt Verification fails
        Worker->>Prisma: ScanJob FAILED, WARNING notification, redacted diagnostics
    else Verified, autoOpenPRs off
        Worker->>Prisma: ScanJob STAGED for Migration Studio review
    else Verified, autoOpenPRs on
        Worker->>Engine: step4Result.verifiedFiles
        Engine->>Sandbox: Second pre-push gate run
        Engine->>GitHub: Branch, commit, PR
        Engine->>Prisma: PullRequest row, ScanJob COMPLETED
    end
```

## Runtime and Auth Enhancements

Migration entry points share the hardened runtime foundation. The Neon-aware Prisma pool uses explicit lifecycle limits and an idle error listener. The session engine returns valid Layer 1 cache hits immediately and verifies cache misses against PostgreSQL. The client `useSession()` hook hydrates on mount and revalidates on focus, allowing the landing navbar, hero CTA, and footer CTA to change navigation without exposing the HTTP-only token.

The auth API boundary catches Prisma `P1000` credential failures for login and signup and maps them to a clear user-facing response. Future migration branches must preserve this redacted error contract and must not include connection strings or `.env` details in diagnostics.

## Dashboard Operations Architecture

The migration operator enters through a verified two-panel cockpit. A persistent 250px sidebar provides Workspace and Manage navigation. The 64px dashboard navbar provides command search, notifications, and GitHub connection state (`Connect GitHub`, or `{count} Repos Connected` plus `+ Connect Repo`). AST sweeps are triggered from repository rows in the cockpit. The full-width main panel presents health, deprecation, nightly sweep, verified PR, repository, and audit-log telemetry.

The dashboard intentionally removes AI chat surfaces, prompt inputs, model badges, agent suggestion pills, the right sidebar, and the old Neon/Inngest header badges. Session guards remain in both the dashboard layout and page, with unauthenticated users redirected to `/login`.

## Durable Five-Stage Modernization Pipeline

`modernizeRepository` is triggered by `repo/modernize.requested` and records a durable five-stage ScanJob lifecycle:

1. **Dependency Sentinel** discovers supported manifests, audits live registries, runs the OSV audit, and returns `outdatedCount`, `majorDriftCount`, and `deprecatedCount`.
2. **Deep AST Archaeologist & Codebase Doctor** parses up to 150 JS/TS files with the TypeScript compiler API (three rules, flag-only), records import blast radius, persists findings, writes counters every run, writes the deterministic health score and `lastScanAt` only when the tree was read, and writes the graph only when Codebase Doctor rebuilt it. Parsing runs in the app process, not the sandbox (known gap).
3. **AI Codemod Synthesizer** builds the updated `package.json` with `updatePackageJsonVersions()` for up to five packages and asks Gemini for upgrade notes grounded in Stage 2's importing files. Non-`package.json` manifests are listed for review, not edited.
4. **Isolated Sandbox Verification** runs `checkManifestInvariants()` and then the E2B ecosystem check (or the static AST check) on the exact Stage 3 files, with up to three attempts when `isolatedContainer` and `strictInvariants` are both on and one otherwise.
5. **Autonomous PR Generation** ends `STAGED` unless `autoOpenPRs === true`; then it passes `step4Result.verifiedFiles` to `pushGitHubMigrationPr()`, which verifies the default branch head, re-runs the pre-push gate, and opens the PR. It aborts with no write when Stage 4 failed.

Every stage measures its own duration with `Date.now()` and writes `stageLogs.stepN.duration`, logs, tool calls, stage, and status. Stage selection in the UI is governed by `userSelectedStageRef`, so a manual choice is not overwritten by incoming stage progress.

## Real-Time SSE Progress

`GET /api/modernize/stream?repositoryId=<id>` verifies the session and repository ownership, emits the newest ScanJob immediately, polls server-side at 400ms while running, de-duplicates unchanged snapshots, emits `done` for completed or failed jobs, and closes on client abort. The client receives `text/event-stream` events and does not run its own interval polling loop.

## Automation Views and Portal Controls

- `/dashboard/automations` provides filterable repository cards and the sticky five-stage pipeline card.
- `/dashboard/automations/schedule` provides user-owned repository selection, armed state, recurrence cadence, exact time fields, and auto-pause persistence.
- `/dashboard/automations/pipeline` provides the full-page stage diagnostics cockpit, tool calls, terminal logs, and SSE-backed state.
- `CustomDropdown` renders through `createPortal` to `document.body`, uses fixed `getBoundingClientRect()` coordinates, flips upward when the viewport requires it, autofocuses searchable menus, and closes on outside click/Escape/selection/unmount.

## Pipeline Sequence

```mermaid
sequenceDiagram
    actor Operator
    participant Automations
    participant Trigger as /api/modernize/trigger
    participant Inngest
    participant ScanJob as Prisma ScanJob
    participant SSE as /api/modernize/stream
    participant GitHub

    Operator->>Automations: Select repository and run sweep
    Automations->>Trigger: Create owned ScanJob
    Trigger->>Inngest: Send repo/modernize.requested (id run-<scanJobId>)
    Inngest->>ScanJob: Stage 1 dependency + OSV audit
    Inngest->>ScanJob: Stage 2 AST scan, counters, health, graph
    Inngest->>ScanJob: Stage 3 manifest edit + upgrade notes
    Inngest->>ScanJob: Stage 4 invariant check + E2B/static verification
    alt autoOpenPRs on and Stage 4 passed
        Inngest->>GitHub: PR engine: branch head, second gate run, branch, PR
        Inngest->>ScanJob: COMPLETED with PR link
    else autoOpenPRs off
        Inngest->>ScanJob: STAGED for review
    else Stage 4 failed
        Inngest->>ScanJob: FAILED, no GitHub write
    end
    SSE-->>Automations: message snapshots and done event
    Automations-->>Operator: Live stage logs and duration diagnostics
```

## Migration Studio and PR Diff Studio

### Protected Routes and Metrics

`/dashboard/migration-studio` is an SSR overview that queries repositories with the verified user ID, computes finding status counts for PATCHED/PENDING/PR_OPENED, loads recent ScanJobs, and returns null health for never-scanned repositories. `/dashboard/migration-studio/review` accepts `repo`, `file`, and `job` query state, verifies repository ownership, loads findings and historical jobs, and passes them to the review client.

### Review Diff Mechanics

`MigrationReviewView` groups findings into a hierarchical changed-files tree and renders a complete contextual file model. Split mode uses a single vertical scroll container and a two-column grid so original and modernized lines stay synchronized without JavaScript scroll coupling. Unified mode renders the same line model inline. Gutter markers distinguish deletions with rose `-` and additions with emerald `+`. `renderSyntaxLine` applies read-only editor token classes, while the code search highlights matches in amber.

The action bar sits directly on `#09060C`, uses a single ChevronLeft back control, repository/file breadcrumbs, Split/Unified controls, copy actions, and Approve & Push to GitHub. The right Changed Files explorer is corner-attached, collapsible, supports nested overflow, and displays only Repository and Branch in its footer.

### GitHub Push and Vertex Synthesis

`POST /api/migrations/synthesize` verifies finding ownership, calls the Vertex model, persists `proposedCode`, and marks the finding PATCHED. `POST /api/migrations/push` calls `pushGitHubMigrationPr()` with `source: "REVIEW"`. The engine verifies repository ownership, resolves the default branch SHA, applies `package.json` findings with `updatePackageJsonVersions()` and source findings with `applyExactSnippetEdit()`, runs the pre-push gate, creates a `graft/modernize-*` branch, opens a GitHub PR, marks findings PR_OPENED, updates a ScanJob summary, and creates a SUCCESS notification. The PR body ends with the verifier's badge line (E2B or static fallback).

### E2B Pipeline and Notifications

Stages 1–5 update ScanJob stage/status before execution and persist stage-specific logs, tool calls, and durations. Stage 4 uses an E2B Cloud Micro-VM with candidates under `/home/user/repo/<path>` (cloned repository) or `/home/user/workspace/<path>` (scratch workspace) when available, then records the zero-error verification receipt or a fallback AST result. Stage 5 persists real branch/PR metadata when `autoOpenPRs === true` and GitHub succeeds; otherwise the run is STAGED. The workflow completion path creates a SUCCESS notification, a sandbox rejection creates a WARNING notification, and `onFailure` creates an ERROR notification.

`GET /api/modernize/stream` accepts a repository or targeted job, emits state over SSE, recovers stale RUNNING jobs after ten minutes without stage progress (`STALE_RUN_MS`), and closes with `done`. Pipeline clients maintain a live active-stage timer, switch to a newly triggered scan job via `connectSse(targetJobId)`, reset state when repositories change, and dispatch `graft:fetch-notifications` on terminal events.

### Notification Contract

`Notification` belongs to `User` with cascading deletion and stores type, details, read state, action URL, and timestamps. `/api/notifications` provides user-scoped GET/POST/PATCH/DELETE operations. `NotificationPopover` fetches on mount and on the browser event only, so pipeline status does not require interval polling.

## Migration Studio Sequence

```mermaid
sequenceDiagram
    actor Reviewer
    participant Studio as /dashboard/migration-studio
    participant Review as /dashboard/migration-studio/review
    participant Prisma
    participant AI as Vertex AI
    participant GitHub
    participant Notifications

    Reviewer->>Studio: Select repository and review diff
    Studio->>Prisma: Load owned findings and historical ScanJobs
    Reviewer->>Review: Open ?repo=&file=&job=
    Review->>Prisma: Load original/proposed code and statuses
    Reviewer->>AI: Request individual finding synthesis
    AI-->>Prisma: Persist proposedCode and PATCHED status
    Reviewer->>GitHub: Approve & Push to GitHub
    GitHub-->>Review: Branch and PR metadata
    Review->>Prisma: Mark findings PR_OPENED and update ScanJob
    Review->>Notifications: Create SUCCESS notification
    Notifications-->>Reviewer: Bell refresh and review link
```

## Route Namespace and Cockpit Infrastructure

The active route contract is:

- `/dashboard/codebase-map` for the Codebase Map explorer.
- `/dashboard/migration-studio` for the Migration Studio overview.
- `/dashboard/migration-studio/review?repo=<id>&file=<path>&job=<id>` for the PR Diff Studio.
- `/dashboard/profile` for developer identity and profile image management.
- `/dashboard/settings` for persistent sandbox and PR policy controls.

Retired `/dashboard/map`, `/dashboard/migrations`, and `/dashboard/migrations/review` paths must not be used in navigation, notifications, map migration handoffs, automation completion toasts, or command-search navigation.

`CommandSearchDialog` opens from the 64px navbar with Cmd/Ctrl+K or click, debounces `/api/search`, and returns authenticated repositories, deprecation findings, and quick-navigation destinations. UploadThing's authenticated `profileImage` route handles image CDN persistence. `User.settings` stores `isolatedContainer`, `autoOpenPRs`, and `strictInvariants` preferences; the settings route also writes `strictTypeScript` as a compatibility alias.

## Dark Theme and Layout Contract

The root layout uses a static dark html class and no dynamic theme provider. Global CSS defines Deep Obsidian, Hyper Crimson, dark color-scheme, six-pixel crimson scrollbars, Geist system sans typography, and the shared 32px `pb-8` dashboard breathing room.

The Migration Studio uses permanent dark mode with Hyper Crimson accents, global crimson scrollbars, and standardized `pb-8` dashboard spacing.

## Agent Studio and Autonomous Swarm

### Route and Persistence

`/dashboard/agent-studio` is a force-dynamic protected server page that accepts `?chatId=<id>` and passes `initialChatId` into `AgentStudioView`. The parent dashboard shell retains the 250px sidebar and 64px navbar; the inner viewport uses `h-full min-h-0` so local chat scrolling cannot tuck behind the navbar.

`AgentStudioConversation` belongs to `User` and stores title, pinned state, and timestamps. `AgentStudioMessage` belongs to a conversation and stores role, content, serialized thinking, tool calls, sub-agent data, interactive UI state, and creation time. Chat CRUD and stream continuations must validate both conversation and assistant-message ownership.

### SSE and AI SDK Contract

`POST /api/ai/studio/stream` uses `runAutonomousStreamSession` with Vertex AI through bounded `streamTextWithRetry` calls. It emits `conversation_init`, `thought_delta`, `text_delta`, `tool_delta` (changed tool calls, whole tabs when new, finished, or rewritten, and `tabAppend` text otherwise), `tool_update` (full state for card changes), `done`, and `error` events, plus a `: ping` comment every 15 seconds, while allowing multiple model/tool rounds inside one assistant bubble and one SSE connection. The route exports `maxDuration = 300` and passes `req.signal` to the runner. The runner never restricts `toolChoice` or stops on a timer (Gemini ignored `"none"` and AI SDK 7 failed the step with `AI_ToolChoiceViolationError`). It compacts older tool results between rounds, keeps partial text on a `fullStream` error, continues to the next round when tools already ran, and throws only when a turn produced nothing. The route saves whatever streamed and sends `done`; the Studio client shows the saved turn if the connection drops. Normal turns persist one user row and one assistant row; continuations update the authorized assistant row without duplicate bubbles.

The Lead Architect has 20 operational tools: eleven shared archaeology/security/sandbox tools and nine Studio-only tools. Multi-facet requests dispatch the AST Deprecation, Dependency Tracer, Migration Synthesizer, and Custom Archaeologist sub-agents in parallel. Each sub-agent uses `streamText` and forwards chunks through `createTabStreamer`, which emits updates no more often than every 60ms. `SwarmTabs` renders live tabs and the Head Architect's 2–4 sentence briefing below them. `ThinkingAccordion` renders only tool calls and returns null when the tool list is empty.

### UI Behavior

`AgentStudioView` uses a container-local `scrollViewportRef`, `useLayoutEffect` scroll locks, a centered floating scroll-to-bottom pill, a retryable dark-rose error card, and a pinned `StudioInput` whose textarea remains typeable while the send button is disabled during streaming. `StudioHistorySidebar` is a frosted 280px rail with search, pinned/recent sessions, rename, pin, delete, new-session, and collapse controls. `InChatRepoSelector` uses a searchable dropdown with health telemetry and a locked `main` branch.
The Head Architect produces a 2–4 sentence executive briefing after the parallel sub-agent tabs.
The Head Architect produces a concise 2 to 4 sentence executive briefing after the parallel sub-agent tabs.

## Post-Commit Agent Studio Refinements

### Continuation State Machine

A normal turn creates one user row and one assistant row. A repository selector continuation creates no new user row, resolves an authorized assistant row, removes the selector tool from carried tool state, persists submitted interactive UI with the chosen repository, updates the same assistant row, and emits its durable ID in `done`. The client merges by durable ID and keeps the selector timer active until continuation completion. Reloading chat history parses serialized `interactiveUi` and renders the submitted detail card.

### Cardless Swarm and Doctor Tab

`createTabStreamer` emits calling state immediately and throttles Markdown deltas to 60ms. `SwarmTabs` filters empty tabs, caps ten content-bearing tabs, keeps first-stream order, and renders cardless Markdown directly on the Agent Studio canvas. The pill strip appears only when multiple tabs are ready; calling tabs show a spinner without LIVE text. `run_codebase_doctor` emits a first-class `codebase_doctor` tab with topology metrics, diagnostics, health score, and recommended next steps.

### Mermaid and Studio Chrome

`MarkdownRenderer` uses a singleton Mermaid loader, in-memory SVG cache, 150ms debounce, parse pre-validation, DOM-error cleanup, and `suppressErrorRendering`. Mermaid loading, rendered SVG, and source/error fallback share a fixed `h-[320px]` box. Agent Studio adds a shimmer Thinking state, tool-only accordion, Copy/Read Aloud action bar, gradient sticky input without backdrop blur, and a collapsed rounded history pill.

### Notification Presentation State

`NotificationPopover` fetches twenty rows, filters by `graft_popover_cleared_at` and `graft_popover_dismissed_ids`, displays five, and refreshes on `graft:fetch-notifications`. Clear and dismiss actions are presentation-only and retain full PostgreSQL notification history for the notifications page.

## Shared Grounding, Toolsets, and Push Engine

`lib/github/repo-file-tools.ts` is the shared real-code boundary. It resolves user-owned repositories, lists known paths, searches source/findings, fetches files in parallel, and builds grounded sub-agent context. Large files return a 1–250 preview plus symbol outline, explicit ranges cap at 350 lines, individual lines cap at 500 characters, batches cap at 12 files, and grounded context caps at 10 files.

`createSharedArchaeologyTools` provides eleven shared tools to both Agent Studio and Sidebar Archaeologist, including the E2B sandbox verifier and the approval-card security-fix tool. The sandbox verifier accepts no free-form command. `getOrchestratorTools` excludes Studio-only operations, including `push_to_github_pr`. `getStudioTools` composes the shared set with nine Studio-only tools, including workspace search, web/news search, pipeline triggers, Codebase Doctor, and explicit-only `push_to_github_pr`, for 20 total tools.

`buildGroundedRulesBlock` injects zero-hallucination citation and formatting rules into all subagents. `buildRawConversationMessages` supplies the latest 15 raw persisted turns without compaction. `searchWorkspaceEntities` powers both `/api/search` and the Studio `search_workspace` tool, while `universalSearch` supports code, general, docs, and news modes with 8-second provider timeouts.

`pushGitHubMigrationPr` is the shared GitHub write engine. It resolves an owned repository/token, reads base branch/tree, applies explicit file edits or staged findings (structural `package.json` edit, strict exact-once snippet edit for source files), runs the pre-push gate, creates blobs/tree/commit/branch/PR, updates matched findings, updates an owned ScanJob, and creates a Notification. AI tools never call it directly: `push_to_github_pr` creates a pending approval card, and the engine runs after a server-verified click. It runs without a click only from Stage 5 and webhook remediation when `autoOpenPRs === true`. Known gap: a push with explicit files marks every open finding in a pushed file PR_OPENED.

## Rendering and Inspection Parity

Shiki Core loads Tokyo Night languages lazily through `createJavaScriptRegexEngine` and maintains a 250-entry line cache. `MarkdownRenderer` delegates fenced code to `ShikiCodeBlock`, preserves selectable text, and shares Copy/Speak message actions with Sidebar Archaeologist.

`createTabStreamer` centralizes 60ms tab deltas, file tracking, path normalization/matching, finalization, and error tabs. `ToolCallItem.files` drives simultaneous crimson inspected-node halos and auto-expanded glowing file-tree rows through `isFilePathMatch`. `codebase_doctor` is a first-class `SubAgentResultTab.type`.

## Handoff and Navigation Architecture

- The Codebase Map node inspector's `Send to Migration` action navigates directly to `/dashboard/migration-studio/review?repo=<repoId>&file=<encodedFilePath>` and mounts the selected file's unified diff.
- The Command Search palette navigates flagged deprecation findings directly to `/dashboard/migration-studio/review?repo=<repoId>&file=<encodedFilePath>`.
- A missing or unauthorized repository on `/dashboard/migration-studio/review` performs a pure redirect to `/dashboard/migration-studio`, never to a retired migration route.
- Automated sweep completion toasts and Inngest notification rows use `/dashboard/migration-studio/review?repo=<id>&job=<id>` action URLs.
- Canonical route handoffs must not introduce fallback shims for `/dashboard/map`, `/dashboard/migrations`, or `/dashboard/migrations/review`.


## Landing Showcase Architecture

The landing page is organized as a focused sequence rather than a repeated diff tour:

1. The flagship Agent Studio hero uses the `#simulation` anchor.
2. `AlternatingShowcaseSection` presents four capability cards anchored at `#architecture`, `#security`, `#codemods`, and `#pipeline`.
3. `LandingFooter` follows the upgraded CTA card with trust badges, live five-stage engine status, smooth-scroll capability links, platform links, and Kiroween 2026 attribution.

Each showcase has a strict `h-[580px]` outer frame and an internal `overflow-y-auto scrollbar-thin` content region. The Codebase Map card uses a seven-column layout with a `w-[38%] min-w-[250px]` sidebar so the WebGL graph retains the majority of the width. The Security Watch card points to `/dashboard/vulnerabilities`.

The landing navbar exposes the five single-word power links Studio, Architecture, Security, Codemods, and Pipeline. `scrollToSection()` performs smooth hashless navigation to the corresponding anchors. The Agent Studio showcase keeps workspace/sidebar copy left-aligned and avoids duplicating message actions inside the autonomous loop tab.
