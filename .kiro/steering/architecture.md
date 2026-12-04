---
inclusion: always
---

# Architecture Rules

## Route Groups and Navigation

- Keep `app/page.tsx` as the public landing page at `/`. The landing page has three core sections: Hero with Flagship Agent Studio Swarm, four alternating capability cards anchored at `#architecture`, `#security`, `#codemods`, and `#pipeline`, and the upgraded high-conversion CTA card with the comprehensive multi-column dark footer from `components/navigation/landing-footer.tsx`. The redundant ModernizationSlider section is not part of the active landing flow.
- Keep authentication screens in `app/(auth)/`: `/login` and `/signup`. Authenticated users must be redirected to `/dashboard`; unauthenticated users must not reach protected workspace routes.
- Keep the protected product cockpit in `app/(app)/`: `/dashboard` uses the two-panel workspace layout, with a fixed 250px left sidebar and a full-width analytics main panel, and must enforce authentication on the server.
- Use Next.js 16 App Router Server Components by default. Add `"use client"` only for hooks, browser APIs, form state, or interactive client behavior.

## Typography and Visual System

- Use modern clean sans-serif typography everywhere: `var(--font-geist-sans)` with the system fallback stack `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
- Do not use serif fonts in headings, inputs, cards, navigation, page copy, or new components. Use the configured Geist Mono family only for code-like labels where appropriate.
- Use the Hyper Crimson Red and Deep Obsidian tokens consistently: `#09060C` obsidian base, `#130D16` surface, `#261829` idle border, `#F43F5E` crimson glow, and `#FF2A5F` primary.
- Preserve the glowing status badges, crimson switches, radio selection cards, dynamic aura states, and Kiroween 2026 Costume Contest styling. Prefer existing UI primitives over duplicate implementations.

## Landing Navbar, Hydration, and URL Behavior

- Use `components/navigation/landing-navbar.tsx` for the public landing navigation and pass the server-side session snapshot into it.
- At `scrollY <= 20`, render the flush navbar at `top-0` with `max-w-7xl` (1280px), `h-[74px]`, transparent background, and no visible border.
- At `scrollY > 20`, render the navbar exactly one percent smaller with `max-w-[1265px]` and `h-[72px]`, rounded-full geometry, frosted obsidian translucency, `backdrop-blur-2xl`, and `border-white/[0.08]`.
- Use `useSession()` in the landing navbar and CTA controls. The hook fetches `/api/auth/session` on mount, revalidates on window focus, exposes `isAuthenticated`, `user`, `isLoading`, and `mutate`, and never exposes the session token to client code.
- Center navigation uses five single-word power links: `Studio`, `Architecture`, `Security`, `Codemods`, and `Pipeline`. Map them to `#simulation`, `#architecture`, `#security`, `#codemods`, and `#pipeline` through hashless `scrollToSection()` calls. These controls must scroll smoothly without mutating the browser URL.
- Use programmatic `scrollToSection()` smooth scrolling for landing-page navigation. Do not use hash anchors for these controls and do not mutate the browser URL with `#` fragments.
- Render `Dashboard →` for authenticated visitors and `Sign In` plus `Get Started` for guests. The hero and footer CTA controls route authenticated users to `/dashboard` and guests to `/signup`.

## Sessions and Authorization

- Use the dual-layer session engine in `lib/auth/session.ts`. `getVerifiedSession()` is the required boundary for every protected page and protected API route.
- Layer 1 is the five-minute in-memory session cache. A valid, unexpired Layer 1 hit is the immediate fast path and returns the cached user/session without a redundant database query. A cache miss or expired entry must fall through to Layer 2 PostgreSQL verification of the `graft_session_token` session record.
- Set the session cookie as HTTP-only, `SameSite=Lax`, scoped to `/`, and `Secure` in production. Do not expose session tokens to client JavaScript.
- Use the implemented endpoints `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/session`; keep `/login` and `/signup` glassmorphic and redirect successful authentication to `/dashboard`.
- Passwords must use PBKDF2 with a fresh cryptographically random 16-byte salt and constant-time verification.
- Login and signup handlers must catch database credential failures such as Prisma `P1000`, return a clear user-facing response, and keep connection details and secrets out of logs and response bodies.

## Database, Connection Pool, and Multi-Tenancy

- Use Prisma 7 through the `@prisma/adapter-pg` driver-adapter pattern with the PostgreSQL pool configured in `lib/prisma.ts` and `prisma.config.ts`. Keep Prisma clients and database operations on the server.
- Detect Neon connection strings and configure the pool with Neon SSL support. Keep `max: 10`, `idleTimeoutMillis: 30000`, and `connectionTimeoutMillis: 5000` explicit.
- Register an idle-pool error listener to prevent unhandled PostgreSQL client errors; it logs through `logSafeError()` so raw pg messages (which can name the database host) never reach logs. Reuse the pool and Prisma client through the development global cache without creating duplicate pools.
- `lib/prisma.ts` fails closed in production: a missing `DATABASE_URL` throws `DATABASE_URL is not set.` Only local development falls back to `postgresql://postgres:postgres@localhost:5432/graft`.
- Every domain model must relate directly to `User` through a required `userId`: `Session`, `Repository`, `ScanJob`, `DeprecationFinding`, and `PullRequest` are the current required models.
- User relations must use cascade deletion where specified so deleting that user's sessions and workspace data does not leave cross-tenant records.
- `DeprecationFinding` records must retain `originalCode` and `proposedCode` for reviewable modernization decisions.
- Keep Inngest functions, privileged GitHub operations, database clients, and secret access server-side.
- Keep the registered workflows in `lib/inngest/functions/modernization.ts`: `modernizeRepository`, `nightlyModernizationCron`, `verifyPullRequest`, and `scheduledRepositorySweep`. The nightly cron remains `0 0 * * *`. The retired `ingestRepository` and `scanAstDeprecations` functions and their `repository/ingest` and `ast/scan.trigger` events must not return: repositories are created only by the authenticated Connect Repos import, and Stage 2 of the pipeline is the only finding producer.

## TypeScript

- Use strict TypeScript with strict null checks and explicit return types for exported functions and public APIs. Zero `any` is the goal for new code. Known gap: some existing files under `app/`, `lib/`, and `components/` still use explicit `any`; do not add new ones.
- Keep source configuration clean by excluding `.npm-cache`, `.next`, `node_modules`, build output, and generated artifacts from TypeScript analysis where appropriate.

## Hackathon Alignment

- The product belongs to the Kiroween 2026 Resurrection category by bringing obsolete and deprecated code back to life through safe modernization.
- The UI belongs to the Costume Contest through the Hyper Crimson spooky visual treatment. Keep the product story visible without weakening security or migration correctness.

## Dashboard Operations Architecture

- `components/dashboard/` is the telemetry and operations layer. Dashboard home, connect, import, automation, and migration operations views must not contain AI chat interfaces, prompt inputs, model badges, or agent suggestion pills. The dedicated `/dashboard/agent-studio` surface is the explicit conversational exception.
- Keep `app/(app)/dashboard/layout.tsx` responsible for the verified session guard, `/login` redirect, fixed sidebar placement, and the two-panel full-height shell.
- Keep `app/(app)/dashboard/page.tsx` responsible for the verified session guard and user-scoped repository query before rendering `DashboardCockpit`.
- Keep the main panel full-width after the fixed 250px sidebar. The dashboard navbar is 64px high and the cockpit owns the vertical analytics scroll area.
- Keep dashboard telemetry focused on user state, repository health, deprecation counts, nightly sweep history, verified pull requests, repository tables, and deprecation audit tables.

## GitHub Authorization and Repository Management

- GitHub access uses a **GitHub App** user authorization, not OAuth scopes. `app/api/auth/github` starts the flow with a random one-time `state` stored in the HTTP-only `graft_oauth_state` cookie (`lib/auth/oauth-state.ts`, path `/api/auth/callback/github`, 10 minutes). `app/api/auth/callback/github` rejects a missing or mismatched `state` before using the code, then exchanges the code, resolves the GitHub profile and email, and persists `githubUsername` and `githubAccessToken` on the verified `User` record.
- The GitHub App needs Contents (read and write), Pull requests (read and write), Webhooks (read and write), Dependabot alerts (read), Metadata (read), and the account permission Email addresses (read). User token expiration is off because no refresh token is stored. The token reaches only repositories where the App is installed.
- Authorizing a GitHub App does not install it. Connect GitHub always starts with authorization (`GITHUB_CONNECT_PATH` = `/api/auth/github` in `lib/github/app-links.ts`), because that flow always redirects back; starting on the install page dead-ends for users who already have the App installed (GitHub shows the Configure page and does not redirect). After saving the token, the callback calls `hasGitHubAppInstallation()` (`GET /user/installations`, `lib/github/app-install.ts`). When the answer is "none" and `GITHUB_APP_SLUG` is set, it redirects to `https://github.com/apps/<slug>/installations/new`; a new install returns to the callback. An unknown answer never forces an install. The App must be public ("Any account") or other GitHub accounts get a 404.
- The callback never trusts `installation_id` (GitHub warns it can be spoofed) and never uses it. A redirect carrying `installation_id` without both a code and the matching `state` restarts plain authorization at `/api/auth/github`; GitHub approves that immediately for a user who just installed, and the second callback has no `installation_id`, so the flow cannot loop.
- The Import page and `/api/github/repos` list repositories through `listGitHubReposForUser()`: the repositories inside the user's App installations (`GET /user/installations/{id}/repositories`), so every listed repository can also be pushed to, with a `/user/repos` fallback for classic OAuth tokens. `GITHUB_APP_INSTALL_PATH` (`/api/github/install`, session-verified) opens the install or Configure page in a new tab; the Import page shows `+ Install on more repositories` (only when `GITHUB_APP_SLUG` is set), a `Refresh list` button, and an install empty state, and the Migration Studio and Security Watch push-error toasts link there when `reconnectRequired` is set.
- Include `githubAccessToken` in the server-side session cache and Layer 2 user selection only for server-side GitHub operations. Never include the token in client session state, rendered props, logs, URLs, or API responses.
- Keep `/api/github/repos` as the authenticated proxy for live GitHub repository discovery. A missing or revoked token must return a reconnectable state and clear the stored token for that same user.
- Keep `/api/repositories` as user-scoped GET/POST management and `/api/repositories/[id]` as user-scoped PATCH/DELETE management. Every query and mutation must use `where: { userId: session.user.id }` or an equivalent compound ownership condition.
- Keep `/dashboard/connect` as the direct cardless connection and connected-repository management page. Keep `/dashboard/connect/import` as the dedicated live GitHub repository discovery and import page.
- Do not use dialogs or modal cards for GitHub connection or repository import. Keep the connection state on the `#09060C` page background and center page content with `w-full max-w-6xl mx-auto`.
- Optimistic repository monitoring toggles must persist `scanEnabled` through the user-scoped repository API and revert local state when persistence fails.

## Dashboard Layout and Sub-Page Routing

- Keep `app/(app)/dashboard/layout.tsx` as the single authoritative protected shell that mounts `DashboardSidebar` at 250px and `DashboardNavbar` at 64px for `/dashboard`, `/dashboard/connect`, `/dashboard/connect/import`, and future dashboard sub-routes.
- Keep all dashboard sub-pages inside the remaining main panel and wrap their content with `w-full max-w-6xl mx-auto` for centered alignment on wide screens.

## Codebase Map and Vertex AI Explorer

- Keep `/dashboard/codebase-map` inside the protected dashboard route group and preserve the parent sidebar/navbar shell.
- Use the two-phase map flow: no `repo` query renders the repository intelligence grid; `?repo=<id>` renders the full direct-background architecture canvas without a page reload.
- Synchronize map and chat state with `?repo=<id>&chatId=<id>` using `history.pushState()` and `history.replaceState()`, never hash fragments or forced reloads.
- Keep `CodebaseMapCockpit`, `ArchitectureNodeGraph`, `CodebaseFileTree`, `AiChatSidebar`, and `MarkdownRenderer` as separate component boundaries.
- Ground the Archaeologist only through `@ai-sdk/google-vertex` with Gemini 3.7 Flash. Keep AI conversations, messages, tools, and repository access behind verified user ownership.
- Preserve the direct `#09060C` canvas, floating graph/file controls, bottom-left legend accordion, responsive repository footer, and hydration-safe Markdown rendering.

## 3D Codebase Architecture Engine

- Use Three.js WebGL with `OrbitControls` inside `components/map/architecture-node-graph.tsx`. The renderer must use `alpha: true` and `renderer.setClearColor(0x000000, 0)` so the graph remains transparent over the Deep Obsidian base and ambient crimson gradients.
- Enforce strict source-code whitelisting in `lib/github/repo-tree-scanner.ts`. Discard dotfiles such as `.gitignore`, `.env`, `.eslintrc`, and `.git`; lockfiles such as `package-lock.json`; build/noise folders such as `node_modules`, `.next`, `dist`, `build`, and coverage; Markdown; media; fonts; and source maps. Graph inputs must be real `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.py`, `.go`, `.rs`, `.prisma`, or `package.json` source/config files only. Finding paths injected into the graph pass the same `isStrictCode` whitelist and join only when the real tree was read.
- Never create synthetic or virtual symbol nodes. Every graph node must map to a whitelisted repository path and carry a 3D coordinate. When the GitHub tree cannot be read, the graph is empty; there is no sample-path fallback.
- Known gap: graph edges are heuristic (community hub links plus filename-based links in `build3DArchitectureGraph()`), not real import edges.
- Generate spherical coordinates `(x, y, z)` with core community hubs near `r ≈ 100` and outer modules in domain shells around `r ≈ 170–290` to reduce two-dimensional edge crossing.
- Treat `z` as required graph data. The renderer may normalize legacy records only while invalidating them; it must not silently accept missing coordinates as a valid cached graph.
- Use the cache invalidation contract in `/api/repositories/[id]/map/route.ts` and `app/(app)/dashboard/codebase-map/page.tsx`. `isOldMock` must invalidate absent or empty graphs, graphs containing `.gitignore` or `checkout.tsx`, and graphs with any node missing `z`. The map route saves only `architectureGraph` and `fileTree` (and only when the tree was read); opening the map is not a scan.
- If `lastScanAt === null`, never show a fake health score, flag count, fixed count, or scan timestamp. Use `Unscanned`, `Pending First AST Scan`, `Scan Queued`, and `—` placeholders until an AST sweep persists a scan. Only pipeline Stage 2 writes `lastScanAt`, and only after it read the real source tree. `healthScore` keeps its schema default of 95; the dashboard, automations overview, Codebase Map grid and map route, Migration Studio overview, Agent Studio repository selector, command search (`lib/search/workspace-search.ts`), and the AI repository context (`lib/github/repo-file-tools.ts`, which tells the model the repository is unscanned) suppress it while `lastScanAt` is null. Known gap: the Security Watch detail query (`lib/security/vulnerability-queries.ts`) still returns the raw value, though no screen renders it.
- Auth boundaries in `app/api/auth/login/route.ts`, `app/api/auth/signup/route.ts`, and auth pages must sanitize Prisma `P1000`, `P1001`, `P1002`, `P1003`, and database-reachability errors. Suppress Turbopack traces, filesystem paths, database hostnames, raw Prisma messages, and credentials from logs and client responses.

## Multi-Ecosystem Dependency Sentinel

- Keep `lib/tools/dependency-scanner.ts` manifest-driven and ecosystem-neutral. Discover `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, and `go.mod` without hardcoding a single runtime.
- Audit dependencies against the matching live registries: npm `https://registry.npmjs.org/<pkg>/latest`, PyPI `https://pypi.org/pypi/<pkg>/json`, crates.io `https://crates.io/api/v1/crates/<pkg>`, and Go Proxy `https://proxy.golang.org/<mod>/@latest`.
- Chunk dependency audits in batches of 15 and execute each batch concurrently with `Promise.all`. Record real elapsed time from `Date.now()` and classify major, minor, patch, or current drift plus registry deprecation/yank notices.
- Return auditable scanner output: manifest, ecosystem, dependency totals, drift counts, deprecated items, logs, tool calls, duration milliseconds, and formatted duration.

## Durable Modernization Pipeline

- Trigger `modernizeRepository` from the Inngest event `repo/modernize.requested` through the local development endpoint at `http://127.0.0.1:8288` when running the Inngest Dev Server. The function runs with `concurrency: { key: "event.data.repositoryId", limit: 1 }`, so one repository has at most one run at a time. Every dispatch carries an idempotency `id`: `run-<scanJobId>` for the manual trigger (`app/api/modernize/trigger/route.ts`) and Agent Studio (`dispatchScanJobToWorker` in `lib/ai/studio-tools.ts`), `sched-run-<repositoryId>-<scheduledFor>` for scheduled sweeps, and `push-<repositoryId>-<sha>` for On Push.
- Keep the five durable stages in order: Dependency Sentinel; Deep AST Archaeologist and Codebase Doctor; AI Codemod Synthesizer; Isolated Sandbox Verification; Autonomous PR Generation.
- Persist each stage's name, status, logs, tool calls, `startedAt`, `completedAt`, `durationMs`, and formatted `duration` on the user-owned `ScanJob` through `beginPipelineStage()` and `finishPipelineStage()` in `lib/automation/pipeline-stage-writer.ts`. Never reuse a total pipeline duration for individual stages.
- Stage 2 must scan real source structure, parse the repository's JS/TS files with the TypeScript compiler API (`lib/ast/`), persist user-owned deprecation findings, record each upgraded package's import blast radius, and save scan state. It writes `outdatedDepsCount` and `deprecatedApisCount` on every run, writes the deterministic `healthScore` (`computeHealthScore()` in `lib/automation/health-score.ts`) and `lastScanAt` only when the real source tree was read, and writes the architecture graph only when Codebase Doctor rebuilt it. Stage 3 must build the real updated manifest with the structural package.json edit and may use Vertex AI only for upgrade notes grounded in Stage 2's importing files. Stage 4 must verify the exact files Stage 3 produced, starting with the manifest invariant check. Stage 5 must push exactly the files Stage 4 verified and must verify the default branch head through the authenticated GitHub API.
- Preserve the existing workflow boundaries for `nightlyModernizationCron`, `verifyPullRequest`, and `scheduledRepositorySweep` alongside `modernizeRepository`.
- `nightlyModernizationCron` (`0 0 * * *`) is the Nightly Schedule Keeper. It starts no scans. It re-sends alarms for enabled repositories due in the next 24 hours (same event ID as the original, so Inngest drops it when the original still exists) and re-queues runs more than ten minutes overdue. Duplicate alarms are harmless because only one run can claim an occurrence.
- `verifyPullRequest` reports the persisted Stage 4 receipt (`PASSED`, `FAILED`, or `UNVERIFIED`, plus `e2b` or `static_ast` mode) from the ScanJob. It must never return hardcoded pass values for typecheck, lint, or tests.

## Real-Time Modernization UI

- Use `app/api/modernize/stream/route.ts` as the authenticated Server-Sent Events boundary. The stream must emit the current scan job immediately, subsequent changed stage snapshots, and a final `done` event, then close on completion, failure, or client abort.
- Do not reintroduce client-side `setInterval` polling loops for pipeline progress. Server-side polling and SSE snapshot de-duplication own progress delivery.
- Keep `/dashboard/automations` as the filterable repository overview, `/dashboard/automations/schedule` as the recurrence/time configuration view, and `/dashboard/automations/pipeline` as the full stage diagnostics and terminal-log cockpit. All routes must enforce verified sessions and user-scoped repository ownership.
- A stage's status, timer, and tool calls come only from that stage's own `stageLogs.stepN` record, read through `getStageStatus()`, `getStageStartMs()`, and `getStageDurationMs()` in `lib/automation/pipeline-stages.ts`. A finished stage stays DONE regardless of the run's overall status. A user-selected stage stays selected until the user picks another stage or starts a new run.

## Migration Studio and PR Diff Architecture

- Keep `/dashboard/migration-studio` as the protected SSR Migration Studio overview. It queries user-owned repositories, derives `PATCHED`, `PENDING`, and `PR_OPENED` counts, summarizes ScanJobs, and suppresses health metrics for repositories without `lastScanAt`.
- Keep `/dashboard/migration-studio/review?repo=<id>&file=<path>&job=<id>` as the protected review studio entry point. Every repository, finding, and historical ScanJob query must remain scoped to the verified user.
- Use `migration-review-view.tsx` as a read-only GitHub-style diff viewer. It must support Split and Unified modes, a single shared vertical scroll container for both columns, complete file context, line-number gutters, syntax-colored tokens, live code search, and match highlighting.
- Keep the review action bar directly on the `#09060C` canvas with a single ChevronLeft control, repository/file breadcrumbs, Split/Unified toggle, copy controls, and the crimson `Approve & Push to GitHub` action that changes to `View GitHub PR` after success.
- Keep the changed-files explorer corner-attached from below the action bar to the bottom edge. It must be collapsible, support nested folder/file navigation with horizontal and vertical overflow, and show only Repository and Branch in its footer.
- Use `/api/migrations/synthesize` for authenticated Vertex AI/Gemini 3.7 Flash finding synthesis and `/api/migrations/push` for authenticated GitHub branch/PR creation, finding status updates, ScanJob summary updates, and SUCCESS notifications.

## Migration Pipeline, E2B, and Notifications

- Each durable modernization stage must write its own `stage`, `currentStageName`, `status`, logs, tool calls, and duration before and after execution. Stage 4 uses E2B Cloud Micro-VMs with candidates under `/home/user/repo/<path>` (cloned repository) or `/home/user/workspace/<path>` (scratch workspace) when configured, with a TypeScript AST fallback when no E2B key exists.
- Stage 5 opens a PR only when `settings.autoOpenPRs === true`: it passes `step4Result.verifiedFiles` to `pushGitHubMigrationPr()`, which verifies the default branch head, re-runs the pre-push gate, creates the branch and PR, and records real PR metadata. Otherwise the run ends `STAGED` with no GitHub write. Stage 5 aborts with no write when Stage 4 failed.
- `/api/modernize/stream` accepts `repositoryId` or targeted `scanJobId`, always looks runs up by ID and verified `userId` together, emits initial and changed ScanJob snapshots with `serverNow` over SSE, marks a run FAILED only after ten minutes without stage progress (`isStaleRun()`), and emits `done` and closes on any terminal status (`COMPLETED`, `STAGED`, `FAILED`) or abort.
- Store pipeline outcomes in the user-owned `Notification` model: SUCCESS for an opened PR or a staged run, WARNING when the sandbox rejected a patch, and ERROR when the run itself fails. Notification reads, writes, updates, and deletes must remain user-scoped.
- Use the `graft:fetch-notifications` browser event for on-demand navbar refresh. Do not add interval polling for notifications or pipeline progress.

## Profile, Settings, Search, and Upload Infrastructure

- Keep `/dashboard/profile` and `/dashboard/settings` as protected cockpit views under the persistent sidebar/navbar shell. Profile reads and writes must remain user-scoped through `/api/user/profile`; settings persist through `/api/user/settings`.
- The profile API may edit display name, bio, and avatar URL, but must keep email and GitHub identity OAuth-bound and read-only. Profile image uploads use the authenticated UploadThing `profileImage` route and persist only the returned CDN URL.
- Store user preferences in the Prisma `User.settings` JSON field. The supported operational controls are `isolatedContainer`, `autoOpenPRs`, and `strictInvariants`; accept `strictTypeScript` only as a backward-compatible alias. Retired cosmetic `themeMode` and `colorAccent` fields are not accepted.
- `components/dashboard/command-search-dialog.tsx` is opened from the dashboard navbar or `Cmd/Ctrl+K`. It searches user-owned repositories and deprecation findings through `/api/search` and exposes quick navigation to `/dashboard/codebase-map`, `/dashboard/migration-studio`, `/dashboard/profile`, and `/dashboard/settings`.
- Keep `/api/uploadthing`, `lib/uploadthing.ts`, and `lib/uploadthing-client.ts` server/client boundaries separate. Upload middleware must verify the session and bind uploaded profile images to the authenticated user.

## User Data Model Additions

- `User` owns optional `bio` and JSON `settings` fields in addition to OAuth/profile fields. Any future role field must be added through a Prisma migration and typed API contract; do not infer a role from free-form bio text.
- Never pass `githubAccessToken` or other server-only session fields through profile client props, search results, or browser-visible JSON.

- A `role: String?` developer-role column is planned; `User` has no `role` column today. Known gap: `components/dashboard/profile-main-view.tsx` labels the `bio` field "Primary Developer Role". When the column is added, persist role through a Prisma migration rather than overloading `bio`.

## Agent Studio and Autonomous Swarm Architecture

- Keep `/dashboard/agent-studio` inside the protected dashboard route group under the persistent 250px `DashboardSidebar` and 64px `DashboardNavbar` shell. Enforce `getVerifiedSession()` on the page and every `/api/ai/studio/*` route.
- Accept `?chatId=<id>` in the server page and pass it as `initialChatId` so direct session links hydrate messages server-side without flashing the welcome hero.
- Persist Agent Studio sessions with `AgentStudioConversation` (`id`, `userId`, `title`, `pinned`, `createdAt`, `updatedAt`, `messages`) and `AgentStudioMessage` (`id`, `conversationId`, `role`, `content`, `thinking`, `toolCalls`, `subAgentData`, `interactiveUi`, `createdAt`).
- Use `/api/ai/studio/stream` as the Vertex AI SSE boundary with `runAutonomousStreamSession`, bounded retry helpers, continuous multi-round continuation, `conversation_init`, `thought_delta`, `text_delta`, `tool_delta`, `tool_update`, `done`, and `error` events. `tool_delta` carries only what changed, built per stream by `createToolDeltaEncoder()` in `lib/ai/stream-events.ts`: a tool call only when it changed, a whole tab when it first appears, finishes, fails, or its text does not continue what was sent, and otherwise `tabAppend: { id, text }` with just the new characters. Clients apply it with `applyToolDelta()`. Every character is still sent when it streams; nothing is simulated or replayed. `tool_update` carries the full tool, tab, and card state and is sent only for card changes and continuations. Tool calls sent over SSE drop `result` (`toSseToolCall()` in `lib/ai/stream-events.ts`); the persisted rows keep it.
- Validate supplied `conversationId` and `assistantMessageId` against the verified user's conversation ownership before updating or continuing an existing assistant message. Tool confirmations must update the same assistant row and never create duplicate user or assistant bubbles.
- When a request has multiple facets, the Lead Architect dispatches `run_ast_deprecation_subagent`, `run_dependency_tracer_subagent`, `run_migration_synthesizer_subagent`, and `run_custom_subagent` concurrently through the operational tool suite.
- All sub-agents use Vertex `streamText` with `onChunk`. `createTabStreamer` throttles tab deltas to 60ms, emits live `SwarmTabs`, and finalizes each tab independently. The Lead Architect executive briefing is 2–4 sentences below the tabs.
- `ThinkingAccordion` renders only tool action logs and returns `null` when no tools were called. It must never render raw reasoning paragraphs.
- Keep Agent Studio chat and history state user-scoped, sanitize stream errors, and close/clean up stream resources on client abort.

## Agent Studio Continuations and Streaming Refinements

- During `ask_repository_selection` continuation, resolve the existing assistant row by authorized `assistantMessageId` or the latest assistant row in the authorized conversation, remove the selector tool from carried tool calls, persist `interactiveUi.status = submitted` with the selected repository, and return the durable assistant message ID in the `done` SSE event.
- The submitted repository selector must survive direct chat reloads through serialized `AgentStudioMessage.interactiveUi`. The client replaces the selector with a full-width target repository detail card showing repository, locked branch, health, deprecations, and outdated dependencies.
- Use cardless `SwarmTabs` content directly on the chat canvas. Mount only tabs with non-empty Markdown, cap at ten, preserve first-to-stream ordering, show the pill bar only when two or more tabs have content, and render `codebase_doctor` as the Codebase Architecture tab.
- Reserve an identical fixed `h-[320px]` Mermaid viewport for loading, rendered, and source/error states. Use cached singleton Mermaid rendering, 150ms parse/render debounce, suppressed DOM errors, and sanitized fallback source.
- Keep ThinkingAccordion's shimmer visible while streaming before tools arrive, then hide it after completion if no tools were called. Completed assistant messages expose Copy and browser Read Aloud actions with cleanup on unmount.
- Keep NotificationPopover clearing non-destructive: localStorage cutoff/dismissal state controls the popover while PostgreSQL notification history remains available on `/dashboard/notifications`.
- NotificationPopover presentation state uses `graft_popover_cleared_at` and `graft_popover_dismissed_ids`; it never deletes historical Notification rows.

## Shared Repository Grounding and AI Tool Boundaries

- Use `lib/github/repo-file-tools.ts` for user-scoped repository context, real GitHub file listing, source/symbol search, parallel batch reads, and grounded sub-agent context. Large files over 450 lines return lines 1–250 plus a symbol outline; explicit ranges cap at 350 lines; batch reads cap at 12 files; grounded sub-agent context caps at 10 files.
- Use `lib/ai/tools/shared-repo-tools.ts` and `createSharedArchaeologyTools` for the eleven shared tools: `list_repo_files`, `search_code`, `read_repo_file`, the four grounded sub-agent dispatches, `universal_codebase_web_search`, `check_package_vulnerabilities`, guarded `apply_security_fix_pr`, and `verify_code_in_sandbox`.
- Keep `lib/ai/orchestrator.ts` scoped to the eleven shared archaeology/security/sandbox tools, while excluding Studio-only pipeline, schedule, workspace-search, and GitHub push tools. The Sidebar Archaeologist receives all eleven, including `apply_security_fix_pr` (it only creates an approval card) and `verify_code_in_sandbox` (fixed commands, no free-form input).
- Keep `getStudioTools` as the Agent Studio superset: eleven shared tools plus nine Studio-only tools, including `ask_repository_selection`, `run_pipeline_stage`, `trigger_repository_sweep`, `set_repository_schedule`, `get_staged_diffs`, `run_codebase_doctor`, `search_workspace`, `web_search`, and explicit-only `push_to_github_pr` for 20 total tools.
- Use `lib/ai/subagents/grounding.ts` to enforce real-file/symbol/package citations, GFM tables, language-tagged code blocks, and quoted Mermaid labels. Use `lib/ai/conversation-history.ts` for the last 15 raw persisted turns without summarization or compaction.
- Use `lib/search/workspace-search.ts` for user-scoped repositories, findings, scan jobs, and navigation. Use `lib/ai/tools/universal-search.ts` for code, docs, general, and news modes with provider timeouts and sanitized failures.
- Centralize sub-agent tab behavior in `lib/ai/tab-streamer.ts`: `createTabStreamer`, `normalizeInspectedFiles`, `isFilePathMatch`, `.setFiles()`, `.finalize()`, and `.fail()` are shared by Agent Studio, Sidebar Archaeologist, 3D graph, and code tree.

## Explicit GitHub Push Boundary

- `pushGitHubMigrationPr` writes to GitHub automatically in only two places, both only when the owner's `settings.autoOpenPRs === true`: pipeline Stage 5 and webhook security remediation. Every other write needs a user click: an approved `pr_confirmation` card (`push_to_github_pr`, `apply_security_fix_pr`), the Migration Studio `Approve & Push to GitHub` action, or Security Watch Apply Fixes. Audits, scans, diffs, and AI recommendations never trigger a GitHub write.
- The shared push engine resolves authorized repositories/tokens, creates blobs/tree/commit/branch/PR, updates matched findings, updates an optional owned ScanJob, and creates a SUCCESS notification. Map or finding paths must be explicit and normalized before writes.
- `buildGroundedRulesBlock`, `buildRawConversationMessages`, and `searchWorkspaceEntities` are the canonical grounding/history/workspace-search helpers. `pushGitHubMigrationPr` is the canonical shared PR write engine; it requires a user click or the `autoOpenPRs === true` setting described above.

## Security Watch and Vulnerability Architecture

- Persist one user-owned `VulnerabilityReport` per repository through unique `repositoryId`, cascading User/Repository relations, and status values IDLE, RUNNING, COMPLETED, or FAILED. Store manifest/ecosystem, package counters, risk score, packages JSON, advisoryNews JSON, error, and scannedAt.
- Use `lib/security/vulnerability-advisor.ts` to audit supported manifests against OSV.dev and live registries, normalize severity, select safe UPGRADE/DOWNGRADE/KEEP targets, determine CODE_UPDATE_REQUIRED versus LEAVE_CODE_AS_IS through grounded source checks, and build advisory/release news cards.
- Keep `/dashboard/vulnerabilities`, `/dashboard/vulnerabilities/[repoId]`, `/api/vulnerabilities`, `/api/vulnerabilities/scan`, `/api/vulnerabilities/[repoId]`, and `/api/vulnerabilities/[repoId]/apply` protected and user-scoped. Scan uses Next.js `after()` and does not replace the durable Inngest modernization pipeline.
- Verify GitHub webhook `x-hub-signature-256` with `GITHUB_WEBHOOK_SECRET` when configured, handle dependabot, repository vulnerability, push, and ping events, and schedule user-owned audits with `after()`. For repositories in "On Push" (`webhook`) mode, a push to the default branch dispatches one full 5-stage sweep per commit (ScanJob ID `push-<repositoryId>-<sha12>`, event ID `push-<repositoryId>-<sha>`) instead of the standalone audit.
- Hydrate `/dashboard` through `getDashboardCockpitData(userId)` and `/api/dashboard`; include security summary, at-risk repositories, vulnerability counts, and live PostgreSQL telemetry in the initial snapshot.
- Keep active pipeline progress on on-demand `/api/modernize/stream/active` SSE. It emits snapshot/idle events with `serverNow`, recovers RUNNING/QUEUED jobs after ten minutes without stage progress, and closes when no active jobs remain.
- The dashboard cockpit uses server-hydrated `initialData`, `/api/dashboard` refresh, Security Watch risk telemetry, and interactive `chart JSON` blocks for AI/analytics responses where real metrics are available.

## Security Watch UX, News, and Remediation Architecture

- `components/ui/floating-toast.tsx` is the shared operation-feedback boundary. `FloatingToast` renders a fixed `bottom-6 right-6 z-50` overlay with no layout-flow participation, uses SUCCESS/ERROR/INFO palettes, dismisses automatically with longer action-aware error/success durations, and exposes only sanitized internal or external action links.
- Operation feedback never renders as an inline banner that pushes content. `FloatingToast` carries the Migration Studio push result (with an `Open Connect Repos` action when the push API returns `reconnectRequired`), the pipeline completion and error toasts on `PipelineStagesCard` and `AutomationsPipelineView` (mapped by `toFloatingToast()` in `hooks/use-pipeline-run.ts` and memoized so the dismiss timer is not reset), schedule save success and failure, the login and signup errors, Connect Repos, Import, Profile, Settings, and Security Watch. Persistent state notices present on load (the Connect Repos "GitHub Connection Inactive" notice) and the in-chat stream error card with Retry stay in place.
- Security Watch separates live `NEWS` cards from `RELEASE_ADVISORY` cards. `analyzeRepositorySecuritySnapshot()` returns up to ten news articles and up to sixteen persisted advisory cards, while AI tool payloads intentionally cap each rendered group at five cards.
- `components/vulnerabilities/security-news-marquee.tsx` renders at most ten live news cards in a continuous right-to-left track. Hover pauses the track. Cards use safe HTTP(S) links with `target="_blank"` and `rel="noopener noreferrer"`, and never render provider URLs or image strings without validation.
- `components/ai/markdown-news-cards.tsx` renders the `news-cards`/`news-cards-json` block as two independently capped sections: no more than five `NEWS` cards and no more than five `RELEASE_ADVISORY` cards. Invalid JSON, unsupported card types, and unsafe URLs fail closed without breaking the surrounding assistant message.
- External article imagery follows a three-tier cascade. First use scraped `og:image` or `twitter:image` cover metadata from a bounded HTML fetch. Next preserve a provider thumbnail and upgrade Google CDN image parameters to `=s600` where supported, with ambient glass framing rather than stretching a low-resolution image. Finally render an Obsidian/Hyper Crimson editorial badge with no remote image dependency.
- `lib/security/vulnerability-advisor.ts` disambiguates news searches with ecosystem hints (`npm Node.js`, `Python PyPI`, `Rust crate`, and `Golang module`) and package aliases for common ambiguous names such as Next.js, React, Prisma, Axios, Express, and Zod.
- `lib/github/push-pr.ts` checks repository permissions (`permissions.push`) before writing, and checks the scope header only when it lists scopes (classic OAuth tokens; GitHub App user tokens send it empty). Direct push targets the upstream repository; read-only or external repositories use a user fork and a cross-repository PR head after fork initialization. GitHub 401/403 responses expose only redacted permission guidance and may set `reconnectRequired`.
- Security remediation must use the live pre-check path before writing. `applySecurityFixesWithPreCheck()` checks the current GitHub state and open security PRs so already-patched dependencies and duplicate security PRs do not receive another push. `apply_security_fix_pr` only creates a pending PR approval card; the write happens after a server-verified click on that card. `/api/vulnerabilities/[repoId]/apply` also calls `applySecurityFixesWithPreCheck()`. Ordinary scans, audits, and recommendations never create a GitHub write.
- Security Watch edits `package.json` with `updatePackageJsonVersions()` (a DOWNGRADE pins the exact version) and applies source-code updates with the strict exact-once `applyExactSnippetEdit()` from `lib/ast/snippet-edit.ts`. Known gap: `requirements.txt`, `go.mod`, and TOML manifests are still rewritten by line-level regex in `lib/security/vulnerability-advisor.ts`.

## AI Security Gate and Sidebar Overlay

- Both `/api/ai/stream` and `/api/ai/studio/stream` inject the live Security Watch summary into the system prompt and require `check_package_vulnerabilities` before repository code inspection or modification. AI output must distinguish vulnerable versions to avoid, safe targets, action, code impact, and advisory/news cards.
- The shared archaeology tool surface contains eleven tools: repository listing, code search, repository reads, four grounded sub-agent dispatches, universal web search, vulnerability checking, approval-card security-fix PR preparation, and sandbox verification. Agent Studio adds nine workspace/pipeline tools for twenty total. Sidebar Archaeologist must not receive Studio-only pipeline, schedule, workspace-search, or `push_to_github_pr` tools. It intentionally keeps `apply_security_fix_pr`, which in both surfaces only creates an approval card; general code pushes stay in Agent Studio.
- The Sidebar AI input is an absolute overlay anchored at `bottom-3 left-3 right-3 z-20`, so opening or streaming the chat does not resize the codebase canvas or create document layout shift. Its local viewport owns scrolling while the input remains above graph/file content.
- Keep the existing explicit push boundary for both `push_to_github_pr` and `apply_security_fix_pr`. A security summary or generated patch is evidence for review, not authorization to write to GitHub.

## Universal Pre-Push Verification and Closed Repair Loop

- `lib/sandbox/e2b-verifier.ts` is the universal pre-push verification boundary. Security Watch remediation, AI security-fix and modernization tools, Inngest Stage 5, and webhook-triggered fixes must verify candidate files before creating a GitHub branch or commit.
- The verifier detects Node, Python, Rust, or Go candidates, runs the bounded ecosystem check in one E2B micro-VM session, and returns on the first successful attempt. Failed attempts may invoke a five-step Gemini repair loop, write repaired candidate contents back into the same VM, and retry up to three total verification attempts.
- The shared GitHub engine consumes repaired files only after a passing verification result. A failed result carries `exitCode`, `stderr`, `stdout`, `failedFiles`, attempt count, and a user-actionable diagnostic. No branch, commit, or PR is allowed after the Stage 4 safety abort.
- E2B teardown is unconditional through `finally`/`sbx.kill()`. When E2B is unavailable, the verifier uses an in-memory TypeScript AST fallback and records the weaker verification badge. Candidate path validation, fixed verification commands, a manifest-based path handoff, and token-safe cloning through an environment-scoped git credential helper are implemented. E2B SDK `CommandExitError` results are converted back into exit codes so failed checks reach the repair loop. Complete resource isolation beyond the E2B VM boundary remains a hardening goal.

## Autonomous GitHub Webhook Registration & External Triggers

- `NEXT_PUBLIC_APP_URL` is the only source of the deployed URL, read through `getPublicAppUrl()` in `lib/http/app-url.ts`. It returns the bare origin, or null when the value is unset, not http(s), or (in production) a local or private host such as `localhost`, `127.x`, `10.x`, `172.16–31.x`, `192.168.x`, `::1`, `.local`, or a single-label name. In production it logs one fixed warning per process. Next.js inlines `NEXT_PUBLIC_*` at build time, so the value must be set before the build and a change needs a redeploy. Do not add Vercel URL fallbacks or hardcoded domains.
- `getWebhookConfig()` derives the hook URL only from `getPublicAppUrl()`. When it returns null, registration and removal return a skipped result instead of targeting a fallback domain.
- GitHub sign-in builds `redirect_uri` from `getPublicAppUrl()` and falls back to the request origin only when it is null. When the app URL is set and the request host differs, `/api/auth/github` first redirects to the same route on the app URL (with a `canonical=1` loop guard for proxies that rewrite `req.url`) so the `graft_oauth_state` cookie is set on the host GitHub returns to. The callback uses the same origin for its token exchange and redirects. Preview deployments therefore sign in on the production host.
- `app/layout.tsx` sets `metadataBase` from `getPublicAppUrl()` and leaves it undefined otherwise, so Next.js uses its own Vercel URL default. No hardcoded fallback domain.
- `autoRegisterRepositoryWebhook()` and `removeRepositoryWebhook()` also delete stale Graft hooks, recognized by `isStaleGraftHook()` in `lib/github/webhook-match.ts`: URL path `/api/webhooks/github`, all three Graft events, and a URL different from the current one (for example a local tunnel). Cleanup runs only when `NODE_ENV === "production"`, so a local run never removes the deployed hook. Known gap: a preview deployment that overrides `NEXT_PUBLIC_APP_URL` with its own host would remove the production hook on repositories it syncs. Registrar results report only GitHub status codes, never response bodies.
- `POST /api/repositories` calls `autoRegisterRepositoryWebhook()` after creating an authenticated user-owned repository. `lib/github/webhook-registrar.ts` creates or reuses the `/api/webhooks/github` hook with `push`, `dependabot_alert`, and `repository_vulnerability_alert` subscriptions.
- The webhook route verifies `x-hub-signature-256` with constant-time HMAC SHA-256 when configured, recognizes `ping`, push, Dependabot, and repository vulnerability events, and uses Next.js `after()` to return a fast HTTP 202 while running the user-owned audit in the background.
- Background vulnerability findings may flow through the same pre-push E2B gate and shared PR engine. Automatic webhook remediation runs only when the owner's `settings.autoOpenPRs === true`. With the default `false`, webhook events audit and persist findings without any GitHub write.
- The webhook route resolves the repository by `Repository.fullName`, which is globally unique, so a signed delivery maps to exactly one owner; all later reads and writes use that owner's `userId`.
- Webhook registration and event handling must be idempotent, timeout-bounded, user-scoped, and redacted. Missing production secrets, raw provider diagnostics, and unbounded webhook requests are failures to fix rather than valid success states.

## Developer-Native Iconography

- Do not use generic consumer-AI `Sparkles` or magic-wand icons in navigation, buttons, telemetry, or hero badges.
- Use `Bot` for Agent Studio and chat-session actions, `Workflow` for autonomous modernization and swarm badges, `Cpu` for Migration Studio, `FolderGit2` for Codebase Map, and `Clock` for Nightly Automations. Keep icon changes semantic and do not alter route, state, or authorization behavior.

## Agent Studio Parallel Multi-Chat Background Streaming

- `components/agent-studio/agent-studio-view.tsx` maintains a multi-stream session registry with `activeStreamsRef: Map<string, StreamingSessionData>` and `activeStreamMap: Record<string, StreamingSessionData>`, keyed by durable `conversationId` or a provisional client session ID.
- Streaming runs in the background independently of the active viewport. Switching sessions or selecting `+ New Chat` leaves the existing SSE consumer running, updates that session's state closure, and persists the completed result without blocking the client.
- The composer and Enter handler use per-chat readiness through `isCurrentChatStreaming = Boolean(activeStreamMap[activeViewKey]?.isStreaming)`. Unoccupied chats and `+ New Chat` remain interactive so multiple sessions can run concurrently in one browser tab without reloads.
- Returning to an active background chat reattaches to its live thinking, tool-call, and Swarm Tabs state. Returning to a completed chat hydrates its saved PostgreSQL conversation records.
- Stream aborts and tab unmounts cancel only the associated client reader and must not contaminate other background sessions.

## Swarm Tabs Arrival-Order Stability and Viewport Anchor

- `components/ai/swarm-tabs.tsx` preserves first-come, first-appended tab order through `arrivalOrderRef`. A tab is appended when its sub-agent emits its first non-empty Markdown, and existing positions never shift or re-index.
- `initialActiveTabId` anchors the viewport to the first tab that begins streaming. Secondary and tertiary tabs append silently without stealing the active reading viewport.
- A hookless outer wrapper mounts `SwarmTabsInner` so conditional streaming mounts remain compliant with React's Rules of Hooks.

## Mermaid Diagram and Dependency Blast Radius Invariants

- Mermaid fenced blocks render inside a responsive SVG container with explicit height constraints and centered flex alignment.
- Global styles must not apply blanket SVG size-collapsing selectors such as `[id^="dm_"]`. Mermaid instances use the isolated `graft_diag_<uuid>` render-ID namespace to avoid collisions with third-party extensions.
- Parse and render failures retain a fixed-height viewport and show formatted raw diagram source with a Copy action instead of collapsing to an empty `0px` container.

## SSE Stream Controller and Abort Protocol

- `/api/ai/studio/stream` and `/api/ai/stream` guard controller closure with an `isClosed` flag and `safeClose()` helper, preventing `ERR_INVALID_STATE: Controller is already closed` failures.
- Route handlers attach `req.signal` abort listeners that close the stream, and pass `req.signal` into `runAutonomousStreamSession`, so a client disconnect or navigation stops the model and the runner returns the partial text, which the route saves. Leaving Agent Studio mid-turn therefore saves a partial answer. Known gap: `streamTextWithRetry` takes no abort signal, so a sub-agent stream already running finishes on its own.
- Both routes export `maxDuration = 300` (the Vercel Hobby limit) and send a `: ping` SSE comment every 15 seconds (`SSE_KEEPALIVE_MS`) so connections stay open during silent tools such as the PR approval gate. Both client parsers skip blocks without `data:`. The ping timer is cleared in `safeClose()` and `finally`.

## Pure Direct Routing and Notification Action Contract

- Retired `/dashboard/map`, `/dashboard/migrations`, and `/dashboard/migrations/review` paths have no fallback shims, redirect middle layers, or compatibility aliases.
- Canonical handoffs are `/dashboard/codebase-map` and `/dashboard/codebase-map?repo=<id>`, `/dashboard/migration-studio`, and `/dashboard/migration-studio/review?repo=<id>&file=<path>&job=<id>`.
- Inngest modernization notifications use direct review action URLs: `/dashboard/migration-studio/review?repo=${repo.id}&job=${scanJobId}`. Dashboard pipeline and automations completion toasts use `/dashboard/migration-studio/review`.
- The Codebase Map node inspector sends files directly to `/dashboard/migration-studio/review?repo=${activeRepoId}&file=${encodeURIComponent(node.path)}`.
- Command-search deprecation findings navigate directly to `/dashboard/migration-studio/review?repo=${f.repositoryId}&file=${encodeURIComponent(f.filePath)}`.

## Vercel-Style 3-Tier GitHub OAuth Identity Resolution

- OAuth authentication is backed by the native dual-layer session engine in `lib/auth/session.ts`, with the in-memory Layer 1 fast cache and PostgreSQL Layer 2 verification. Legacy Better-Auth catch-all handlers are retired.
- `User.githubId` is an immutable optional `String @unique` containing GitHub's permanent numeric account identifier, `String(githubUser.id)`. GitHub username and email may change without breaking the account anchor.
- `/api/auth/callback/github` executes a strict lookup hierarchy. Priority 1 resolves by `githubId` and may use `githubUsername` as a compatibility fallback. Priority 2 matches the verified primary email and links the GitHub ID and OAuth token to the existing account. Priority 3 creates a new user only when neither identity matches.
- Existing connected repositories and user telemetry remain attached to the resolved account after GitHub handle renames, email changes, or private-email responses.
- Guest sign-in and registration use `/api/auth/github`, with `/api/auth/signin/github` retained as the fallback redirect handler.

## Universal GitHub Webhook Auto-Lifecycle Architecture

- `lib/github/webhook-registrar.ts` manages the full lifecycle of Graft push and vulnerability-alert webhooks.
- `autoRegisterRepositoryWebhook` idempotently verifies or creates `/api/webhooks/github` with `push`, `dependabot_alert`, and `repository_vulnerability_alert` events using the user's active OAuth token.
- `removeRepositoryWebhook` deletes the Graft webhook from a specific GitHub repository. `syncUserRepositoryWebhooks` asynchronously audits and installs missing hooks across user-owned repositories after OAuth login, sign-up, reconnect, or bulk import. `removeAllUserWebhooks` removes all Graft hooks when the user disconnects GitHub through `POST /api/github/disconnect`.
- Importing a repository through `POST /api/repositories` installs its webhook. Deleting one through `DELETE /api/repositories/[id]` removes the GitHub webhook before deleting the database row. Webhook lifecycle work must remain idempotent, user-scoped, timeout-bounded, and redacted.

## Command Search Instant Navigation and Dynamic Telemetry

- `components/dashboard/command-search-dialog.tsx` renders a static `FIXED_QUICK_ITEMS` list immediately when opened with an empty query. The list contains Quick Navigation for Dashboard, Agent Studio, Codebase Map, Nightly Automations, Migration Studio, and Security Watch, plus Quick Actions for repository import, connection management, profile, and settings.
- Dynamic debounced requests to `/api/search?q=...` execute only after the user types and return live repositories, AST deprecation findings, and current page routes. Empty-query opening must not wait for a network response or show a blank state.

## Dynamic Dashboard GitHub Connection and Repository State

- `components/dashboard/dashboard-navbar.tsx` derives GitHub connection state from the sanitized session snapshot's GitHub identity fields, including `githubUsername` or the server-resolved connection state, without exposing OAuth tokens to client code.
- A disconnected user sees a branded `Connect GitHub` button with the GitHub icon linking to `/dashboard/connect`.
- A connected user sees the green `{connectedReposCount} Repos Connected` pill and a `+ Connect Repo` action. Navbar state must update from the user-scoped repository/session state while preserving the compact 64px operational header.

## Autonomous Stream Continuation and Retry Engine

- Replace artificial `stopWhen: isStepCount(8)` termination in the AI stream architecture with `runAutonomousStreamSession` from `lib/ai/autonomous-runner.ts`. A single assistant turn may continue through multiple model/tool rounds over one SSE connection and remains inside one assistant bubble.
- Each round runs up to 10 steps (`stopWhen: isStepCount(maxStepsPerRound)`, the only step setting; without it AI SDK stops after one step), and a turn runs up to 5 rounds. The model may call tools on every step of every round. Never set `toolChoice` (`"none"`, `"required"`, or a forced tool) or a time-based stop in the runner: Gemini does not reliably follow `"none"`, and AI SDK 7 then raises `AI_ToolChoiceViolationError` and fails the step, which ended long Agent Studio turns with the Retry card.
- A `fullStream` `error` part ends the round. With answer text already written the runner returns it; when tools already ran, it continues to the next round from their results after a one-second pause; with no text and no tool activity it throws `AutonomousStreamError` (fixed message). `streamText` errors log only through `logSafeError()`.
- `/api/ai/studio/stream` saves the turn and sends `done` whenever anything visible streamed (tool calls, tabs, text, or a PR receipt), even if a later step failed; only a turn with no output sends the sanitized `error` event. The Studio client stops reading at `done` and ignores connection errors after it.
- Dropped-connection recovery (Agent Studio only; the Sidebar Archaeologist is unchanged): when the connection drops after the server answered 200 and before `done` (for example `ERR_CONNECTION_RESET` with `TypeError: network error`), the server keeps running and saves the turn. The client keeps the partial answer, tool calls, and Swarm Tabs on screen, freezes the ThinkingAccordion duration at the drop, and shows a connection-lost box below them. It loads `/api/ai/studio/chats/<id>` right away and after waits of 3, 6, 12, 24, and 48 seconds (`RECOVERY_CHECK_DELAYS_MS`, six checks over about 93 seconds), with a per-second countdown between checks. A new turn counts as saved when the last saved message is an assistant message. A continuation (repo selector or PR card) counts as saved only when its row's `thinking.durationSeconds` is above the starting `baseDuration` from `conversation_init`, because the row exists before the turn finishes. When found, the saved turn fills the existing bubble, keeping its React key, so an open ThinkingAccordion stays open and the selected Swarm Tab stays selected. When no check finds it, the box becomes a Retry card below the partial answer. The session stays registered during recovery, so Send stays disabled for that chat only. Recovery stops without changes when the user leaves Agent Studio or deletes the chat. This is a bounded retry after a failure, not polling. A server `error` event, a non-200 response, or a draft chat with no `conversation_init` keep the single saved-turn check followed by the existing Retry card.
- Between rounds, `compactWorkingMessages()` shortens each `tool-result` part older than the last six messages to a 300-character preview once its serialized output exceeds 500 characters, keeping `toolCallId` and `toolName`. Loop detection signs tool calls with their `input`.
- Apply `withAiRetry` and `streamTextWithRetry` with exponential backoff and jitter to Vertex calls in both stream routes and specialized agents: `ast-deprecation.ts`, `dependency-tracer.ts`, `migration-synthesizer.ts`, `custom-subagent.ts`, `codebase-doctor.ts`, and `vulnerability-advisor.ts`. The SSE session handler must emit sanitized error fallback events, commit partial text on clean EOF, and close safely on client abort without duplicate bubbles.
- `lib/ai/vertex-client.ts` authenticates Vertex requests through Google Auth Library JWT credentials. Retry handling must remain bounded, abort-aware, and sanitized; it must not duplicate assistant persistence or tool side effects.

## AI Chat Sidebar and Monotonic Session Lifecycle

- `AiChatSidebar` uses `loadedTargetRef` initialized to `null` to prevent infinite re-fetch loops. `loadSeqRef.current++` creates a monotonic cancellation sequence, and `currentParam !== id` guards discard stale in-flight responses when switching to `+ New Session` or another conversation.
- Initialize `isLoadingChat` synchronously from `Boolean(urlChatId)` so a reload of an existing session cannot flash the empty Welcome Card before its persisted messages hydrate.
- On stream completion and in the final cleanup path, call `onFileReviewRef.current?.([])` to implement Option C graph-selection reset and remove stale 3D node highlights after a turn ends.
- Conversation switching, abort, retry, and persistence must remain user-scoped and must not allow a stale response from a previous chat to overwrite the current session.

## System Settings and Autonomous PR Safety Pipeline

- `User.settings` accepts the three operational controls `isolatedContainer`, `autoOpenPRs`, and `strictInvariants`; `strictTypeScript` remains a backward-compatible alias for the invariant gate. Retire `themeMode` and `colorAccent` as cosmetic ghost fields and reject them at the settings API boundary.
- Stage 4 Sandbox Verification reads `user.settings.isolatedContainer`. When enabled it uses the E2B cloud micro-VM; when disabled it calls `runStaticAstCheck()` directly (never E2B) and records `static_ast_fallback` in the stage tool calls. Stage 4 first runs `checkManifestInvariants()` on the Stage 3 files, then allows up to three verification attempts only when both `isolatedContainer` and `strictInvariants` are on; otherwise it allows one.
- Stage 5 PR Generation reads `user.settings.autoOpenPRs`. When false it must not create a GitHub branch, commit, or PR; it stores verified diffs as `STAGED` in PostgreSQL and creates an in-app review notification. When true it opens the PR only through the shared `pushGitHubMigrationPr()` engine (`source: "PIPELINE"`), which re-runs the pre-push sandbox gate on the real changed files, commits them, and opens the PR. A retried step reuses the run's existing `PullRequest` row instead of opening a second PR. If the engine fails, the run ends `STAGED` with the sanitized reason so the user can review and push manually.
- Rebrand the third setting as **AI Command Runner & Multi-Ecosystem Invariant Gate**. It covers TypeScript/TSX, Python, Rust, and Go checks plus the bounded three-attempt, five-step-per-retry AI self-healing flow.

## Visual Polish Rules

- Remove the glowing red ping-dot animation from the Flame logo across `components/dashboard/dashboard-sidebar.tsx`, `components/navigation/landing-navbar.tsx`, and `components/landing/showcase/agent-studio-showcase.tsx`. The static Flame mark remains; no animated status dot should imply background activity on the brand icon.

## Agent Studio Multi-Chat Streaming and Session Isolation

- `components/agent-studio/agent-studio-view.tsx` and `components/ai/ai-chat-sidebar.tsx` isolate stream state with unique view keys. Saved chats use `viewKey = chatId`; unsaved chats use a regenerated `draftKey = draft-<Date.now()>-<random>` from each `handleNewChat()` call. Singleton draft identifiers such as `__in_flight_new__` are prohibited.
- Per-chat readiness is `isCurrentChatStreaming = Boolean(activeStreamMap[activeViewKey]?.isStreaming)`. Switching chats or opening a new draft never inherits another session's loader, while background streams continue uninterrupted.
- `executeStream` and `streamAssistantTurn` perform identity-safe cleanup by deleting a stream only when `activeStreamsRef.current.get(currentAssignedChatId) === initialSession`. A newer stream for the same conversation cannot be erased by an older completion or abort.
- Clean EOF without an explicit terminal event commits partial assistant text as done. `AbortError` exits silently and must not create a false error bubble.

## Continuous Assistant Identity and Intent-Aware Reading Mode

- Assistant turns mount once directly inside `messages` with a stable `clientKey` such as `turn-<uuid>`. Token deltas update that item in place, and completion only flips `isStreaming` to false. A sibling `streamingAssistant` block outside `messages.map()` is prohibited because it remounts `ThinkingAccordion`, `SwarmTabs`, and `MermaidBlock`.
- `useLayoutEffect` follows `[messages, streamingAssistant?.text]` after paint while `isProgrammaticScrollRef` prevents internal scroll changes from being interpreted as user input.
- Reading mode is latched only by physical user gestures such as `onWheel` with `deltaY < 0` or an upward touch swipe. Passive layout expansion and distance checks must never latch it. While latched, the viewport remains stationary and the `Scroll to Bottom` button stays visible without flicker.
- Reading mode unlatches at `distanceFromBottom <= 32px` or when the user activates `Scroll to Bottom`, after which post-paint streaming auto-scroll resumes. The button renders only for a non-empty, actually scrollable viewport.

## Mermaid Rendering and Isolated Offscreen Sandbox

- Mermaid renders through `getMermaidSandboxStage()` using a fixed offscreen stage: `position: fixed`, `left: -9999px`, `top: -9999px`, `width: 1600px`, `height: 1200px`, `visibility: hidden`, `pointerEvents: none`, and a negative z-index. Zero-width/zero-height measuring hosts and `overflow: hidden` stages are prohibited.
- Every rendered Mermaid block retains the same `my-3 h-[320px] w-full` viewport for loading, SVG, source, and error states. DOM errors are suppressed and removed after rendering; a failed parse keeps the formatted source and Copy action instead of collapsing the container.
- Initialize Mermaid with `theme: "base"` so the custom `#FF2A5F` and `#140D18` variables are not overridden by a dark preset. Queue renders through `enqueueMermaidRender` in FIFO order with the existing debounce to avoid parser-state races.
- `renderMermaidIsolated` must include a safe fallback pass without the stage when measurement fails. Rendering errors must remain visible as the fixed source/error state rather than silently producing a blank card.

## Universal Markdown Table Normalization

- `components/ai/markdown-renderer.tsx` runs `normalizeTables(content)` before ReactMarkdown. It detects fenced and raw unfenced ASCII grid tables and Unicode box-drawing tables, converts separators to GFM pipes, extracts full-width single-cell banners as bold headings, inserts delimiter rows, and strips border/corner characters.
- Normalized tables render through `remarkGfm` and the custom responsive table components with crimson borders, Obsidian backgrounds, and monospace uppercase headers. User bubbles wrap unbroken text with `max-w-[85%] break-words [overflow-wrap:anywhere]`; table content routes through MarkdownRenderer to prevent horizontal overflow.

## Brand Assets and GitHub Disconnect Lifecycle

- The application uses Graft AI flame assets for `app/icon.png`, `app/apple-icon.png`, `app/favicon.ico`, `public/favicon.ico`, `public/site.webmanifest`, and `public/og-image.png`; default Next.js/Vercel favicon assets are retired.
- `POST /api/github/disconnect` clears the authenticated user's GitHub credentials and invokes the webhook cleanup lifecycle so connected repositories do not retain orphaned Graft hooks or OAuth tokens. Account disconnect and reconnect flows remain server-side and user-scoped.

## Per-Repository Scheduled Sweeps (Inngest Delayed Events)

- Every repository has exactly one schedule and is swept once per occurrence. On connect, `POST /api/repositories` saves daily at 12:00:00 AM and calls `syncRepositorySchedule()` with the browser offset, so the default runs at 12:00 AM in the user's local time. Users change it on the schedule page; a manual sweep never changes the saved time.
- `Repository.nextScanAt` holds the next run as one UTC instant (for example, 12:00 AM India is stored as 18:30 UTC). It is null only for "On Push" repositories, which sweep on default-branch pushes. A paused schedule keeps its value; its alarm exits when it fires. The database default for `scanHour` is 12.
- All timing is one UTC instant. The schedule page and the Agent Studio request send the browser's `getTimezoneOffset()`; the server converts the chosen local time to UTC in `lib/automation/schedule.ts`. No timezone column is stored. Daily, weekly, and every-N-days runs advance by fixed UTC durations; monthly runs use the user's local calendar with the same offset. Repositories in daylight-saving regions shift by one hour across clock changes.
- `syncRepositorySchedule()` in `lib/automation/schedule-dispatch.ts` is the only writer of `nextScanAt` from user input. `POST /api/repositories` (connect), `PATCH /api/repositories/[id]`, and the `set_repository_schedule` tool all call it. It sends one `repository/scheduled.sweep` event with `ts` set to the run time and the idempotency ID `sched-<repositoryId>-<ms>`. Inngest holds the event; nothing polls.
- `scheduledRepositorySweep` validates that the repository exists, is enabled, and that `nextScanAt` still equals the event's `scheduledFor`; otherwise it exits as `SKIPPED`. It then queues the next occurrence before dispatching the pipeline, so a failed pipeline never ends the chain. One-time dates and `autoPauseAfterRun` end the chain and set `scanEnabled` false. Each run creates a visible `ScanJob` with `triggeredBy: "CRON"`.
- Claiming is a conditional update on `nextScanAt` (and `scanEnabled`). A second run for the same occurrence, from a duplicate or re-armed alarm, finds nothing to claim and exits as `already_claimed`, so one occurrence can never start two scans.
- The nightly keeper re-arms alarms due in the next 24 hours and re-queues overdue ones. This covers alarms lost on a local dev-server restart or held by a different Inngest environment after deployment, and adds no polling.
- "On Push" repositories have no timed run and are not touched by the keeper.

## In-Chat Pull Request Approval Cards

- `apply_security_fix_pr` (Agent Studio and Sidebar Archaeologist) and `push_to_github_pr` (Agent Studio only) never write to GitHub. They build a plan in `lib/ai/pr-confirmation.ts` and emit a `pr_confirmation` card through the existing `interactiveUi` channel, the same channel as the repository selector.
- Cards persist on the assistant message: `AgentStudioMessage.interactiveUi` in Studio and `ChatMessage.interactiveUi` in the sidebar. A pending card has no expiry and survives reloads.
- A click sends `toolResponse: { type: "pr_confirmation", cardId, decision }` with the exact `assistantMessageId`. The stream route requires an exact message and card ID match in the owned conversation (no latest-message fallback), atomically claims the card from `pending` to `processing`, runs `executePrConfirmation()`, saves the receipt immediately, and only then lets the model continue in the same bubble with a server-written `[Tool Response]`.
- Because approval can come days later, the server re-checks live state: security fixes run `applySecurityFixesWithPreCheck()`; general pushes compare each file's base blob SHA with the SHA recorded at card creation and return `outdated` when the default branch changed them. The E2B gate and shared PR engine run after that.
- Answering a card removes its pending tool row from the carried tool calls and replaces the buttons with a receipt (`opened`, `declined`, `no_longer_needed`, `outdated`, or `failed`). A second click or replayed request receives HTTP 409.
- Card plans for `push_to_github_pr` hold file contents (max 12 files, 400 KB). `redactInteractiveUiForClient()` strips contents from every SSE event and chat-loading response.

## Pipeline Stage State, Server-Anchored Timers, and Run Isolation

- Run statuses are `QUEUED`, `RUNNING`, `COMPLETED` (PR opened), `STAGED` (verified, Auto-Open PRs off or PR open failed), and `FAILED`. `COMPLETED`, `STAGED`, and `FAILED` are terminal; `COMPLETED` and `STAGED` both count as passed sweeps.
- Stage records use `stageLogs.stepN.status` values `running`, `completed`, `staged`, `failed`, and `aborted`, shown as RUNNING, DONE, STAGED, FAILED, and PENDING by `getStageStatus()`. The stage that was current when a run failed shows FAILED.
- Stage timers follow the Agent Studio thinking-timer method: one saved start time, elapsed recomputed from the clock on every tick, and the saved duration once finished. The start time lives on the server (`stepN.startedAt`; Stage 1 uses the run's `startedAt`) so reloads, page switches, and repository switches show the real elapsed time. Clients correct for clock skew with the `serverNow` field on every SSE event (`useServerNow()`).
- `hooks/use-pipeline-run.ts` is the single client for `PipelineStagesCard` and `AutomationsPipelineView`. It tags run, toast, and stage selection with the repository on screen, drops events from stale connections, other repositories, or runs other than the expected one, closes its EventSource on `done`, closes the previous run's stream before Run is clicked, and shows a completion toast only for a run that finished while it was watched.
- `/dashboard/automations/pipeline?repo=<id>&job=<id>` shows that specific run after verifying it belongs to the user and repository.
- `use-pipeline-run` keeps an in-memory run cache keyed by repository (latest run) or repository + run ID, like TanStack Query's default cache: memory only, cleared on reload or tab close, never read or written on the server. Returning to a repository or switching between the automations card and the full pipeline page shows the cached run instantly while the stream refreshes it. A cached `null` means the server confirmed the repository has no runs.
- Route-level `loading.tsx` skeletons exist for `/dashboard/automations` (scoped with the `(overview)` route group so they do not cover `/schedule` or `/pipeline`), `/dashboard/automations/pipeline`, `/dashboard/vulnerabilities` (`(overview)` group), and `/dashboard/vulnerabilities/[repoId]`. Inside the pipeline views, the skeleton shows only while an uncached repository's first stream event is pending; "No Modernization Runs Found" appears only after the server confirms there are none.

## Security Watch Data Loading

- The `/dashboard/vulnerabilities` overview selects only report counts and status, never the `packages` list. Its news feed comes from `loadOverviewNewsCards()`, a parameterized user-scoped query that picks up to 10 unique `NEWS` cards inside Postgres (`jsonb_array_elements`), so release-advisory cards and duplicate articles are not transferred.
- Full `packages` and advisory cards load only on `/dashboard/vulnerabilities/[repoId]`, for that one owned repository.
- Stale RUNNING scan recovery writes to the database only when a loaded report is actually stuck (RUNNING for more than four minutes); normal visits do not issue the update.

## Page Data Loading (Load Only What Is Shown)

- `/dashboard/connect` selects only repository `id`, `name`, `fullName`, `defaultBranch`, `language`, and `scanEnabled`, in parallel with the user lookup.
- The `/dashboard/codebase-map` grid selects only list fields and counts findings with `groupBy`. The saved `architectureGraph` and `fileTree` load only for the repository in `?repo=<id>`; other repositories are fetched on demand from `/api/repositories/[id]/map`.
- `/dashboard/migration-studio` counts findings with `groupBy` and loads only the latest run's `id` and `summary`. Finding rows load only on the review page.
- `/dashboard/migration-studio/review` loads the repository's findings (needed for the diff) and up to ten runs without `stageLogs`, all scoped by the verified `userId`.
- Route `loading.tsx` skeletons also cover `/dashboard/connect` and `/dashboard/migration-studio` (each through an `(overview)` route group so child routes keep their own loading state), `/dashboard/codebase-map` (grid skeleton, or the canvas skeleton when `?repo` is present), and `/dashboard/migration-studio/review`. No page-data caching is used for these routes.

## Client-Safe User Props

- Never pass `session.user`, the `getVerifiedSession()` result, or a raw Prisma `User` to a client component or API response: Next.js serializes every prop field into the page payload, and the session result includes the `Session` row (with `sessionToken`) plus `githubAccessToken`. Build props with `toClientSafeUser()` and `toClientSession()` from `lib/auth/client-user.ts`. `/api/auth/session` returns only `toClientSession()`; the landing page, dashboard layout, dashboard home, settings, connect, and profile pages pass only allow-listed fields.
- API routes return fixed user-facing error strings and log through `logSafeError()` from `lib/http/safe-error.ts` (error class and code only). Stored errors (pipeline failure notifications and ScanJob summaries, `VulnerabilityReport.error`, webhook registration results, AI tool errors) use fixed messages plus at most `describeErrorSafely()`.

## Dashboard, Profile, and Settings Loading

- `getDashboardCockpitData()` selects repository scalars only and computes graph node/edge counts in Postgres (`jsonb_array_length`); it never loads `architectureGraph`, `fileTree`, finding `originalCode`/`proposedCode`, or vulnerability `packages`/`advisoryNews`. The one-time PR import runs only on a process's first load per user.
- `/dashboard/profile` runs its user lookup and three counts in parallel.
- `loading.tsx` skeletons cover `/dashboard` (through the `(overview)` route group so dashboard sub-routes keep their own loading states), `/dashboard/profile`, and `/dashboard/settings`.
- A run is stale only when it is RUNNING/QUEUED and has had no stage start or finish for ten minutes (`STALE_RUN_MS`). Stale runs become FAILED, never COMPLETED.
- A staged Stage 5 saves the PR title and description it built (`step5.prTitle`, `step5.prBody`, capped at `STAGED_PR_BODY_MAX_CHARS`): the version table with drift and importer counts from Stage 2, Gemini's grounded upgrade notes from Stage 3, and the verification results. When the Approve push names that run and passes no body, `pushGitHubMigrationPr()` reads them through `loadStagedPrDescription()` (scoped by `userId`, `repositoryId`, and run ID), adds the committed file list and an "Approved in Graft Migration Studio" closing line, and appends the fresh pre-push verification badge. No extra Gemini call runs at push time. Runs staged before this change, and pushes with no run selected, keep the plain file-list body.
- Stage 5 in the `staged` state shows a STAGED badge and a `See Code Diff` link to `/dashboard/migration-studio/review?repo=<id>&job=<id>` on both the automations card and the full pipeline page. These views never write to GitHub; the push happens on the review page. An opened PR shows `View PR #N`.
- Stage 2 keeps one open finding per repository, `filePath`, and `symbolName` (status `PENDING` or `PATCHED`): a repeat sweep refreshes the open finding instead of inserting a duplicate.

## Pull Request Records

- `PullRequest` (`userId`, `repositoryId`, optional `scanJobId`, `number`, `url`, `title`, `branchName`, `source`, `filesChanged`, `createdAt`, unique `repositoryId + number`) records every PR Graft opens. It cascades from `User` and `Repository`; `scanJobId` is set null when the run is deleted.
- `pushGitHubMigrationPr()` writes the row for every source: `PIPELINE` (Stage 5), `REVIEW` (Migration Studio), `AGENT_STUDIO` (approval card push), and `SECURITY` (Security Watch, sidebar security card, webhook fixes). PRs opened before records existed are imported once per user from "Pull Request Created" and pipeline completion notifications as `EARLIER`.
- When a push names a run owned by the same user and repository, the engine saves the PR link on `step5`, marks it `completed`, and moves a `STAGED` run to `COMPLETED`. For an approved push (any source except `PIPELINE`) it also replaces the staged Stage 5 log lines ("Nothing was pushed to GitHub") with the approval, the passed pre-push gate, and `Opened PR #N with M file(s) on branch …`, so a run never contradicts its own PR. The Dashboard pipeline carousel shows an emerald `View PR #N ↗` link (only `https://github.com/` URLs) instead of `Review Diffs →` once `step5.prUrl` exists. Resolved findings get `status: PR_OPENED` and `resolvedAt`.

## Dashboard Telemetry Contract

- `getDashboardCockpitData()` counts runs by status with database `groupBy` (not a capped list), counts each repository/file/package finding once, and counts PRs from `PullRequest` rows, never from finding counts.
- It returns raw 14-day activity timestamps (`activity`); `buildTimeline()` in `lib/dashboard/timeline.ts` groups them by the browser's local day after mount. Resolved findings are dated by `resolvedAt`.
- The next run is the soonest `nextScanAt` across enabled scheduled repositories, shown with its repository and local time. "On Push" repositories are counted separately.
- Run timing, stage averages, verification mode counts, sweep triggers, and the awaiting-review queue come only from persisted ScanJob stage records.

## Automation "Last Run" Line

- `/dashboard/automations` and `/dashboard/automations/pipeline` show each repository's newest run (start time, age, trigger, status) through `components/dashboard/last-run-line.tsx`. The line renders only when the repository has at least one run. Any trigger counts: `MANUAL` (Manual), `CRON` (Scheduled), `WEBHOOK` (On Push), and `STUDIO_AI` (Agent Studio).
- The overview loads one row per repository with `loadLatestRunsByRepository()` (`DISTINCT ON ("repositoryId")` over `scan_job`, scoped by `userId`). The pipeline page loads its repository's newest run with `loadLatestRun()`. Both live in `lib/automation/last-run-queries.ts` and select only `id`, `status`, `triggeredBy`, and `startedAt` (plus `completedAt` for the dashboard).
- Hydration safety: the server passes `serverNowMs` from its data loader. The age text is computed from `startedAt` and that timestamp, so the server HTML and the first browser render match. The local date/time renders only after mount behind a fixed-width placeholder, and the browser clock takes over on a 60-second tick. Never call `Date.now()` or `toLocaleString()` during render.
- The line updates live for the repository whose stages are on screen. `PipelineStagesCard` reports its streamed run through `onRunChange`, and the pipeline page reads `usePipelineRun()` directly. `pickNewerRun()` keeps the newest run, so a run opened with `?job=` never replaces it, and a failed trigger restores the previous value.

## Query Hygiene (Load Only Used Columns)

- Every Prisma read selects the fields its caller uses. A bare `findFirst`/`findMany`/`include` on `Repository` returns `architectureGraph` and `fileTree`; use it only where those columns are rendered or processed.
- Writes whose result is unused return `select: { id: true }`, including `beginPipelineStage()`/`finishPipelineStage()`, `syncRepositorySchedule()`, and the PR engine's run update.
- `resolveRepoContext()` resolves the target with a name-only query, then loads the graph, file tree, and up to 100 findings for that one repository. A supplied `repositoryId` that the user does not own returns `null`; it never falls back to another repository.
- `getVerifiedSession()` is wrapped in React `cache()`, so the dashboard layout and page share one lookup per server render. Route handlers still verify on every call.
- `/api/modernize/stream` polls every 400 ms with an explicit run select, skips a tick while the previous read is still running, and ends with `done` plus close when its run row disappears. `/api/modernize/stream/active` loads only RUNNING/QUEUED runs per tick and loads the 5 latest finished runs once when none remain.
- `getDashboardCockpitData()` loads 25 recent runs (`RECENT_RUN_LIMIT`) for the carousel and timing/verification panels, reads each repository's newest run with `loadLatestRunsByRepository()`, counts pull requests with `groupBy` on `source` and `repositoryId`, loads 15 days of PR `createdAt` for the chart, and loads only the 6 recent PRs it shows.

## Source AST Engine and Real Pipeline Middle Stages

- `lib/ast/source-scanner.ts` is framework-free. `scanSourceFile()` parses one file with `ts.createSourceFile` and returns imported packages (import, re-export, `require()`, dynamic `import()`) plus rule hits. It never throws and never edits code.
- Rules have stable IDs and are gated on the repository's declared versions: `react/dom-render` (React 18+), `next/router-in-app-dir` (files under `app/` or `src/app/`), and `node/new-buffer`. Rule hits are flag-only findings (`status: PENDING`, `proposedCode: null`); detection stays separate from transformation.
- `lib/ast/repo-source-scan.ts` reads whitelisted JS/TS paths from the real GitHub tree (`RealRepoStructure.sourcePaths`), skips build output, `.d.ts`, and minified bundles, and caps a sweep at 150 files of 200 KB with 10 concurrent fetches so Stage 2 fits one Vercel Hobby request. The GitHub token is sent only to the GitHub API.
- `lib/ast/manifest-edit.ts` owns package.json edits: `nextVersionSpec()` keeps the original `^`/`~`/exact style and refuses ranges, tags, URLs, and workspace/file references; `updatePackageJsonVersions()` parses, changes only targeted version values, and keeps indentation and the trailing newline; `checkManifestInvariants()` fails on any change other than the declared versions.
- Stage 3 and the Migration Studio push both use `updatePackageJsonVersions()`, so the file a reviewer pushes equals the file the pipeline verified. Stage 4 verifies `step3Result.files`; Stage 5 passes `step4Result.verifiedFiles` to `pushGitHubMigrationPr()`, which re-runs the pre-push gate on those exact files. A run with no file changes verifies and pushes nothing.
- Stage 2 and Stage 3 use the same `MANIFEST_UPGRADE_LIMIT` (5) packages so manifest findings match the PR. Rule findings are capped at `AST_FINDING_LIMIT` (25) per sweep, one per file and rule.
- Source scanning covers JS/TS only. Python, Rust, and Go repositories still get the Stage 1 manifest audit; their manifest upgrades are listed for review, not edited automatically.
- `nextVersionSpec(constraint, version, exact = false)` pins the exact version when `exact` is true (Security Watch downgrades); otherwise it keeps the original `^`/`~` style.
- Stage 2 parses repository files with the TypeScript compiler API inside the app process (parse only; target code is never executed). Known gap: this parse does not run in the isolated sandbox.
- `lib/automation/health-score.ts` owns the health score. `computeHealthScore()` returns `100 − 4×codeFindings − 5×deprecatedPackages − 3×majorUpgrades − 1×minorPatchUpgrades`, clamped to 0–100, from Stage 1 and Stage 2 counts. `lib/ai/codebase-doctor.ts` uses the same function and asks Gemini only for a one-sentence summary; Gemini never sets the score.
- `lib/ast/snippet-edit.ts` `applyExactSnippetEdit()` applies a reviewed finding's `proposedCode` to a source file only when `originalCode` occurs exactly once; every other character stays identical, and JS/TS results are re-parsed and refused if syntax errors increase. The PR engine (`lib/github/push-pr.ts`) and Security Watch code updates use it. It is not an AST codemod; AST recipes are planned in `.kiro/specs/source-codemods`.
- No push path runs the target repository's own `tsc`, tests, or this project's Vitest suite. Running the target's typecheck is planned (source-codemods Requirement 4).
## Kiro Artifacts

- `.kiro/agents/spec-auditor.md` is a read-only custom agent that audits checked spec tasks against the code. When it flags an overclaimed task, reword or uncheck the task in the same change and note "Found by spec-auditor"; never edit code just to match a claim without the user's approval.
- Stage 2 log lines report only values from that run: files parsed out of the repository's real JS/TS total, per-rule hit counts with the first file and line or the reason a rule did not apply, blast-radius importers, findings saved against Stage 1's outdated total, and Codebase Doctor's node, edge, and health numbers. Never print a fixed sentence in place of a result.
- Notifications and toasts may use the Kiroween voice ("No ghosts found", "stays buried"), but every message must still say what happened and what to do next. Stage logs and PR bodies stay factual. Keep notification titles that code matches on (`Pull Request Created:`, `Modernization Sweep Completed:`) unchanged.
## Repository-Scoped Sidebar Conversations

- Every Sidebar Archaeologist `Conversation` belongs to exactly one repository: `Conversation.repositoryId` is required, cascades on repository delete (disconnecting a repository deletes its sidebar chats), and is indexed with `userId` and `updatedAt` for the per-repository list. Agent Studio conversations are not tied to a repository and are unaffected.
- `GET /api/ai/chats?repositoryId=<id>` requires the repository and returns only the verified user's conversations for it. `GET /api/ai/chats/[id]?repositoryId=<id>` matches chat ID, user, and repository in one query; a chat from another repository or user is a 404. `POST /api/ai/chats` and `/api/ai/stream` verify that the user owns the repository before creating a conversation, and `/api/ai/stream` continues a conversation only inside its own repository. Rename and delete are scoped by user (`findFirst`/`deleteMany` with `userId`).
- `ChatHistorySheet` receives `repositoryId`, fetches only that repository's conversations, refetches when the repository changes, and shows "No conversations found for this repository." when empty.
- `AiChatSidebar` records the repository of every chat it loads or creates (`chatRepoRef`). Cached or background-streaming chats are reused only when they belong to the repository on screen; otherwise the server is asked again. Switching repositories re-checks the URL's `chatId` against the new repository or starts a fresh draft. A `?chatId=` that isn't in the current repository shows "No conversation found" with a **Start new chat** action and no retry. The server's `initialChatId` applies to the first page load only: `CodebaseMapCockpit` keeps it in state and clears it (and the URL's `chatId`) when the user returns to the grid or opens a repository, so every later repository opens a new chat. Browser Back/Forward does not yet switch between grid and map (known gap).
