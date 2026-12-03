# Design Document

## Overview

Repository Intelligence is the user-scoped ingestion foundation for Graft. The current codebase implements the user-relational Prisma schema, protected dashboard queries, repository and scan metadata, and Stage 2 of the `modernizeRepository` pipeline as the only scanner and finding producer. The public product shell is a three-section session-aware landing page (hero, four alternating capability cards, CTA/footer) with Hyper Crimson typography and navigation. GitHub OAuth and import, whitelisted source-tree scanning through the GitHub API, the deterministic health score, the 3D architecture map, and automatic webhooks are implemented. Graph edges are heuristic, not real imports. Revision-pinned cloning and per-file AST fingerprints remain future work.

## Architecture

A user connects GitHub through OAuth and imports repositories they own. Import registers the Graft webhook and saves the default 12:00 AM local schedule. Pipeline Stage 2 reads the source tree through the GitHub API with a strict source whitelist, parses JS/TS files with the TypeScript compiler API, computes the deterministic health score (`computeHealthScore()`), and has Codebase Doctor rebuild the 3D architecture graph and file tree. Stage 2 saves health and `lastScanAt` only when the tree was read, and the graph only when Doctor rebuilt it. The Codebase Map, AI Archaeologist, and dashboard telemetry read those records through user-scoped routes.

```mermaid
flowchart LR
    OA["GitHub OAuth (3-tier identity resolution)"] --> IMP["Repository import"]
    IMP --> WH["Webhook registration"]
    IMP --> SCH["Default schedule"]
    SCH --> S2["Pipeline Stage 2: whitelisted tree + AST scan"]
    WH -->|"On Push"| S2
    RUN["Manual / Agent Studio run"] --> S2
    S2 --> HS["computeHealthScore()"]
    S2 --> DOC["Codebase Doctor (graph + file tree)"]
    HS --> REPO[("Repository: counters, health, lastScanAt, graph, file tree")]
    DOC --> REPO
    REPO -->|"/api/repositories/[id]/map with isOldMock check"| MAP["Codebase Map and AI Archaeologist"]
    REPO --> DASH["Dashboard telemetry"]
```

- Graph nodes come only from whitelisted repository paths; synthetic nodes are never created.
- Repository lists load only the fields they show; a graph and file tree load only for the opened repository.
- An unscanned repository (`lastScanAt === null`) never shows a fabricated health score or counts. Only Stage 2 writes `lastScanAt`.
- When the GitHub tree cannot be read, the graph is empty; there is no sample-path fallback.

## Components and Interfaces

### Protected Dashboard and Authorization

The dashboard and repository actions call `getVerifiedSession()` from `lib/auth/session.ts`. The verified user ID is required for every repository lookup and Inngest event. Authorization must complete before GitHub access.

### Repository Registration and Scanning

Repositories are created only by the authenticated Connect Repos import (`POST /api/repositories`), which sets the verified owner. Scanning runs in Stage 2 of the five-stage `modernizeRepository` pipeline: it reads the real repository structure, parses up to 150 JS/TS files, persists user-owned `DeprecationFinding` records (manifest upgrades with proposed code, flag-only rule hits with `proposedCode` null), writes `outdatedDepsCount` and `deprecatedApisCount` every run, writes the deterministic health score and `lastScanAt` when the tree was read, and saves the architecture graph when Codebase Doctor rebuilt it.

The earlier `ingestRepository` and `scanAstDeprecations` Inngest functions were removed. Nothing in the app sent their events, and they assigned unknown repositories to an arbitrary user and saved hardcoded sample findings.

### Landing and Session-Aware Navigation

Repository intelligence now shares the focused landing experience with the public product shell: a flagship Agent Studio hero, four alternating capability cards, and the upgraded CTA/footer. `components/navigation/landing-navbar.tsx` receives `getVerifiedSession()` output, switches between the 74px transparent and 72px frosted states, and uses five hashless power links for smooth scrolling.

### Interfaces

```text
ModernizeRequestedEvent {        // "repo/modernize.requested"
  id: string                     // run-<scanJobId> | sched-run-… | push-…
  data: { repositoryId: string, scanJobId: string }
}

HealthSignals {                  // lib/automation/health-score.ts
  codeFindings: number
  deprecatedPackages: number
  majorUpgrades: number
  minorPatchUpgrades: number
}

ScanJobResult {
  userId: string
  repositoryId: string
  scanJobId: string
  status: QUEUED | RUNNING | COMPLETED | STAGED | FAILED
}

LandingNavigationState {
  isAuthenticated: boolean
  isScrolled: boolean
  scrollTarget: string
}
```

## Data Models

- `User` owns `Session[]`, `Repository[]`, `ScanJob[]`, and `DeprecationFinding[]`.
- `Repository` has required `userId`, belongs to one user, owns scan jobs and findings, and stores health metrics.
- `ScanJob` has required `userId` and `repositoryId`, with cascade ownership cleanup.
- `DeprecationFinding` has required `userId` and `repositoryId`, optional `scanJobId`, and retains `originalCode` and `proposedCode`.
- Indexed file metadata and fingerprints are planned to be keyed by scan and path so the same revision can be reconciled idempotently.

## Correctness Properties

### Property 1: User-Scoped Results

Every repository, scan job, and finding returned to a user has a `userId` equal to the verified session user.

**Validates: Requirements 1.6**

### Property 2: Unauthorized Repositories Are Never Processed

An unauthorized repository cannot reach clone, parse, or persistence steps.

**Validates: Requirements 1.6, 2.1**

### Property 3: Reproducible Scan Metadata

Reprocessing the same repository revision produces equivalent scan metadata and fingerprints.

**Validates: Requirements 2.3, 3.1**

### Property 4: Deterministic Health Score

The health score is deterministic for identical metric inputs, is always an integer in 0–100, and never rises when a problem is added (`tests/health-and-snippet.test.ts`).

**Validates: Requirements 4.3**

### Property 5: Isolated Parse Failures

A parse failure for one file does not discard successful metadata for unrelated eligible files.

**Validates: Requirements 3.2**

### Property 6: Hashless Landing Navigation

Landing navigation scrolls without adding a hash fragment to the browser URL.

**Validates: Requirements 5.2**

## Error Handling

Authorization failures stop the workflow before any GitHub read. Persistence failures produce `ScanJob` failures with redacted diagnostics. An unreadable GitHub tree leaves health, `lastScanAt`, and the saved graph unchanged and says so in the Stage 2 log. Unreadable or oversized files are counted in the log and do not expose source contents. Duplicate dispatches are dropped by the event idempotency `id`, and per-repository concurrency keeps one run per repository at a time; repeated findings reconcile by repository, file path, symbol name, and open status. (Planned: reconciliation by revision and fingerprint, and isolated clone cleanup.)

## Testing Strategy

Test authorization and user isolation with cross-user repository requests. Test the landing navbar at both scroll thresholds, verify the 1% dimension reduction, and assert that navigation leaves `window.location.hash` unchanged. Test the three landing sections, session-aware CTA routing, clean sans-serif font usage, and Hyper Crimson tokens. Health-score purity and source-scanner behavior are covered by Vitest and fast-check in `tests/`. Test tree filtering, AST fingerprint determinism (planned), retry reconciliation, and the Prisma cascade relations as the ingestion layer is expanded.

## Sequence

```mermaid
sequenceDiagram
    actor User
    participant Landing as Public Landing Page
    participant Auth as getVerifiedSession
    participant Dashboard
    participant Inngest
    participant Worker as modernizeRepository
    participant GitHub
    participant Prisma

    User->>Landing: Open /
    Landing->>Auth: Check session
    Auth-->>Landing: Authenticated or guest state
    User->>Dashboard: Open dashboard or sign up
    Dashboard->>Auth: Verify graft_session_token
    Dashboard->>Prisma: Read user-scoped repositories
    Dashboard->>Prisma: Create owned ScanJob (Run Sweep)
    Dashboard->>Inngest: Send repo/modernize.requested (id run-<scanJobId>)
    Inngest->>Worker: Run one sweep per repository at a time
    Worker->>GitHub: Stage 1 manifest + OSV audit
    Worker->>GitHub: Stage 2 read whitelisted tree, parse JS/TS
    Worker->>Prisma: Upsert open findings, write counters
    Worker->>Prisma: Write healthScore + lastScanAt only if tree was read
    Prisma-->>Dashboard: User-scoped scan status
```

## Runtime and Auth Enhancements

The runtime foundation now hardens the Prisma 7 adapter connection and session-aware client shell:

- `lib/prisma.ts` detects Neon connection strings, configures the `pg.Pool` with the configured SSL option, caps connections at 10, uses a 30-second idle timeout and 5-second connection timeout, registers an idle error listener that logs through `logSafeError()`, reuses the pool in development, and throws in production when `DATABASE_URL` is missing.
- `lib/auth/session.ts` treats a valid five-minute Layer 1 cache entry as the immediate `getVerifiedSession()` fast path. Cache misses or expired entries fall through to PostgreSQL session verification and repopulate Layer 1.
- `hooks/use-session.ts` provides `{ isAuthenticated, user, isLoading, mutate }`, hydrates from `/api/auth/session` on mount, and revalidates on window focus.
- The landing navbar and CTA controls use the hook for real-time authenticated/guest navigation while retaining clean programmatic scrolling without URL hash changes.

## Dashboard Operations Architecture

The current protected shell is a two-panel operations cockpit:

- `app/(app)/dashboard/layout.tsx` calls `getVerifiedSession()`, redirects unauthenticated users to `/login`, renders the fixed `DashboardSidebar`, and gives the remaining viewport width to the main panel.
- `DashboardSidebar` is fixed at 250px with the Deep Obsidian surface and `#261829` border, current Workspace links for Codebase Map and Migration Studio, Manage links for Profile and Settings, a user profile card, and sign-out action. It intentionally has no Worker Engine status pill.
- `DashboardNavbar` is 64px high with a frosted obsidian surface, clickable Cmd/Ctrl+K command search, notification popover, connected-repository badge, and current repository action. It intentionally has no avatar chip, Neon badge, or Inngest badge.
- `DashboardCockpit` renders global health, four telemetry cards, seven-day analytics, stack distribution, connected repositories, and discovered deprecations audit data across the full remaining width.

## GitHub OAuth and Repository Management

### OAuth and Persistence

The custom GitHub connection flow begins at `GET /api/auth/github`, which starts a GitHub App user authorization with a random one-time `state` held in an HTTP-only cookie; the callback rejects a mismatched `state`. Authorization always comes first because it always redirects back. After saving the token, the callback checks the user's App installations; with none, it sends the user to `https://github.com/apps/<GITHUB_APP_SLUG>/installations/new`, and a new install returns to the callback. The Import page lists only the repositories inside those installations. The callback never uses `installation_id`; a redirect carrying it without a trusted code and `state` restarts plain authorization. A GitHub App has no OAuth scopes: access comes from the App's permissions and the repositories it is installed on. `GET /api/auth/callback/github` exchanges the code at GitHub, reads the authenticated profile and primary email, then updates or creates the Graft user with `githubUsername` and `githubAccessToken`. The access token is a server-side credential used only for GitHub API calls.

`lib/auth/session.ts` includes `githubAccessToken` in the user shape cached by Layer 1 and selected by Layer 2. Client-facing session responses and component props must sanitize this field before hydration.

### Repository APIs

- `GET /api/github/repos` reads the verified user's stored token, proxies live GitHub repositories, maps them to a clean repository shape, and clears a revoked token for that same user.
- `GET /api/repositories` returns only repositories where `userId` equals the verified session user.
- `POST /api/repositories` creates an imported repository with `userId` from the verified session and active nightly scan defaults.
- `PATCH /api/repositories/[id]` updates monitoring fields only after finding the repository with both route ID and verified user ID.
- `DELETE /api/repositories/[id]` deletes only a repository owned by the verified session user.

### Dashboard Sub-Pages

`app/(app)/dashboard/layout.tsx` is the persistent protected shell and mounts the 250px `DashboardSidebar` and 64px `DashboardNavbar` once for all nested views. `/dashboard/connect` renders the direct cardless GitHub connection state or the connected repository list with live search and optimistic `scanEnabled` switches. `/dashboard/connect/import` discovers live GitHub repositories, provides an inline back control, displays full-width search and repository cards, and imports selected repositories through the user-scoped API. Dashboard content uses `w-full max-w-6xl mx-auto` for centered alignment.

## Repository Management Sequence

```mermaid
sequenceDiagram
    actor User
    participant Connect as /dashboard/connect
    participant OAuth as GitHub OAuth
    participant Callback as /api/auth/callback/github
    participant Prisma
    participant Proxy as /api/github/repos
    participant Import as /dashboard/connect/import
    participant Repos as /api/repositories

    User->>Connect: Open protected connection page
    Connect->>OAuth: Redirect to GitHub App authorization with one-time state
    OAuth-->>Callback: Authorization code
    Callback->>OAuth: Exchange code and fetch profile
    Callback->>Prisma: Persist githubUsername and githubAccessToken
    Callback-->>Connect: Redirect connected=true
    User->>Import: Open import sub-page
    Import->>Proxy: Request live authorized repositories
    Proxy->>OAuth: Fetch /user/repos with stored token
    OAuth-->>Proxy: Repository list
    User->>Repos: Select Import & Monitor
    Repos->>Prisma: Create row with verified userId and scanEnabled=true
    Prisma-->>Import: Imported repository
```

## Codebase Map, Architecture Graph, and AI Archaeologist Explorer

### Architecture and Component Hierarchy

The protected map feature is mounted at `/dashboard/codebase-map` inside the persistent dashboard shell:

- `CodebaseMapPage` verifies the session, resolves `repo` from Next.js search params, queries the selected user's repository metadata, and passes the initial repository state to `CodebaseMapCockpit`.
- `CodebaseMapCockpit` owns the two-phase experience. Without `?repo=`, it renders the connected-repository intelligence grid with a two-column search/list and inspection card. With `?repo=<id>`, it renders the full-height direct-background map canvas, graph/file tabs, repository footer, and `AiChatSidebar`.
- `ArchitectureNodeGraph` renders the interactive Three.js WebGL 3D dependency graph, OrbitControls, raycast hover/click interaction, dotted transparent canvas, zoom, node filters, selected-node inspector, AI review rings, and the floating Legend accordion.
- `CodebaseFileTree` renders the recursive code-file tree, full-width search, folder expansion, deprecated-file markers, AI Inspecting badges, and migration handoff.
- `AiChatSidebar` renders the Vertex AI Archaeologist conversation UI, streaming assistant responses, tool activity, conversation history, new-chat controls, and conditional `SwarmTabs`.
- `MarkdownRenderer` renders React Markdown v10 output with safe code detection, Mermaid, KaTeX, tables, and hydration-safe paragraph/code structure.

### URL State Management

The map uses query parameters without page reloads:

- `?repo=<id>` selects the repository and is written with `history.pushState()` when a repository is opened. Returning to the intelligence grid removes `repo` and `chatId` with `pushState()`.
- `?chatId=<id>` selects the AI conversation and is written or removed with `history.replaceState()` while the Archaeologist sidebar opens, loads history, or starts a new conversation.
- The two parameters compose as `?repo=<id>&chatId=<id>` so map and conversation state survive client interactions without full navigation reloads.
- The selected map file can hand off to Migration Studio through its encoded `file` query parameter.

### Architecture Graph and Canvas

The graph canvas is a transparent Three.js WebGL scene over the Deep Obsidian `#09060C` base and ambient crimson radial gradients. `WebGLRenderer` uses `alpha: true` and `setClearColor(0x000000, 0)`. `OrbitControls` provides damped orbit, pan, and zoom interaction. `Raycaster` powers real-time node hover tooltips and click-to-focus camera targeting.

`SphereGeometry` nodes use 3D `(x, y, z)` coordinates generated from spherical domain shells. Core community hubs sit near `r ≈ 100`; outer modules occupy `r ≈ 170–290`. Standard nodes use `r = 4–5px`, hubs `r = 8px`, and deprecated nodes `r = 6px` with animated `RingGeometry` halos. Edges are `LineSegments` with semantic community colors and adjacency spotlighting.

The scanner supplies only whitelisted real source paths and no synthetic symbol nodes. The semantic palette is API & Routes `#5B8FF9`, Services & AI `#B794F4`, UI & Views `#68D391`, Entry & Config `#F6E05E`, Data & Security `#4FD1C5`, and AST Violations `#FC5C65`.

The top-left HUD enforces `max-w-[calc(100%-240px)]` for category filters. The selected-node inspector uses `absolute top-1/2 -translate-y-1/2 right-7 z-30 w-80`, leaving space for the AI sidebar toggle. The bottom-left accordion is titled `Legend` and defines the graph state colors and inspection edge styles.

### Code Files View

The Code Files control uses an icon-only ArrowLeft back button followed by the file search bar. The recursive tree remains directly on the canvas without wrapper card borders. Selecting a file can mark it as AI-inspected and hand it to Migration Studio.

### Dedicated Repository Footer

The footer persists across graph and file views with `min-h-11 max-h-24 overflow-y-auto`, `flex-wrap`, and responsive truncation. Its left side contains repository name, full path, default branch, and language stack. Its right side contains a pulsing green `<score>% Health` badge (or `Unscanned` when `lastScanAt` is null) and `Sweeps: <state>`, where `describeSweepState()` reads `scanEnabled` and `scanFrequency` and returns Scheduled, On every push, or Paused. The language shows GitHub's reported language, or `—` when GitHub has none; it is never defaulted to TypeScript. The footer must remain readable and avoid overlap on smaller screens.

### Vertex AI Archaeologist

`AiChatSidebar` is grounded through `@ai-sdk/google-vertex` and Gemini 3.7 Flash. It uses a 380px open panel, a vertically centered sticking tab (`top-1/2 -translate-y-1/2`) that moves from the sidebar's `-left-5` edge to the right viewport edge when closed, and an in-sidebar `ChatHistorySheet` with `absolute inset-0 bg-black/65` so history never darkens the map canvas.

The sidebar exposes Conversation History and New Conversation controls without duplicate close buttons. History is scoped to the repository on screen: every `Conversation` has a required `repositoryId`, and the list, detail, and stream routes match it together with the verified user. Streaming text uses a local `accumulatedText` variable so the final done event cannot lose deltas through a stale React closure. `SwarmTabs` renders sub-agent tabs only when multiple sub-agents execute concurrently.

### Markdown and Hydration Safety

`MarkdownRenderer` is compatible with react-markdown v10 by detecting inline code with `!match && !rawCode.includes("\\n")`, unwrapping outer `pre` nodes, and rendering paragraph nodes as `<div className="my-1.5 leading-relaxed">`. This avoids invalid `<pre>` inside `<p>` nesting and prevents React 19/Next.js 16 hydration warnings.

## 3D Map, Scanner, Cache, and Auth Safety Contracts

### Source Whitelist

`repo-tree-scanner.ts` filters GitHub tree blobs before building the file tree or graph. Dotfiles and dot-directories, lockfiles, build/dependency/cache folders, Markdown, licenses, media, fonts, and source maps are rejected. Only `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.py`, `.go`, `.rs`, `.prisma`, and `package.json` paths are eligible. Finding paths pass the same `isStrictCode` check before injection, and join only when the real tree was read, so a database finding cannot reintroduce a forbidden path. When the tree cannot be read, the file tree and graph are empty; there is no sample-path fallback. Known gap: `build3DArchitectureGraph()` links nodes to community hubs and by filename, not by real imports.

### Cache Invalidation and Unscanned State

Both the map API and server map page apply `isOldMock`: absent, malformed, or empty node arrays, `.gitignore`, `checkout.tsx`, or missing `z` invalidates persisted graph data. The API regenerates the graph and persists only `architectureGraph` and `fileTree`, and only when the tree was read; the page withholds invalid SSR cache data. Opening the map is not a scan: it never writes `healthScore` or `lastScanAt`, and it returns `healthScore: null` while `lastScanAt` is null. A repository with `lastScanAt === null` receives no fabricated health or scan counts. The cockpit uses `Unscanned`, `Pending First AST Scan`, `Scan Queued`, and `—` placeholders.

### Auth Sanitization

Login and signup classify Prisma `P1000`, `P1001`, `P1002`, `P1003`, and database reachability/network errors into a sanitized 503 response. Auth pages translate those responses into human-friendly connectivity messaging. No Turbopack traces, filesystem paths, database hostnames, credentials, or raw Prisma diagnostics may cross the API boundary.

## 3D Architecture Sequence

```mermaid
sequenceDiagram
    actor User
    participant Map as /dashboard/codebase-map
    participant API as /api/repositories/:id/map
    participant Scanner as repo-tree-scanner
    participant Graph as Three.js ArchitectureNodeGraph
    participant AI as Vertex AI Archaeologist
    participant Prisma

    User->>Map: Select repository
    Map->>Prisma: Load user-owned graph and lastScanAt
    alt Valid 3D graph cache
        Prisma-->>Map: Non-empty graph with x/y/z coordinates
    else Old, empty, or missing graph
        Map->>API: Request authenticated map regeneration
        API->>Scanner: Fetch and whitelist real source paths
        Scanner-->>API: File tree, 3D nodes, and heuristic edges (empty if tree unreadable)
        API->>Prisma: Persist graph and file tree only (health and lastScanAt untouched)
        API-->>Map: Fresh graph data
    end
    Map->>Graph: Render transparent WebGL scene
    Graph-->>User: Orbit, hover, raycast focus, filters, and legend
    User->>AI: Ask repository question
    AI-->>Graph: Reviewed file paths and sub-agent state
```

## Modernization Pipeline Integration

Repository Intelligence now feeds a durable `repo/modernize.requested` workflow. Stage 1 audits the repository's ecosystem manifest, Stage 2 traverses real source structure, parses JS/TS files, and writes counters, the deterministic health score, `lastScanAt`, and graph/file-tree state, and ScanJob stage logs preserve per-stage duration and tool calls for the Automation Console. The authenticated repository ID remains the ownership boundary for every trigger and stream request.

`/api/modernize/stream` provides a user-scoped SSE projection of ScanJob stage changes. The automation views consume that stream for the repository overview, schedule page, and full pipeline diagnostics without browser-side interval polling. The pipeline surfaces dependency audit output, AST/Doctor findings, the Stage 3 manifest edit and upgrade notes, Stage 4 invariant and sandbox verification, and Stage 5 results: a STAGED run by default, or a PR opened through the shared PR engine when `autoOpenPRs === true`.

## Current Cockpit Route and Account Architecture

The active cockpit route hierarchy uses `/dashboard/codebase-map`, `/dashboard/migration-studio`, `/dashboard/migration-studio/review`, `/dashboard/profile`, and `/dashboard/settings`. Retired map/migrations route directories are not part of the current architecture.

The persistent dashboard shell mounts the fixed sidebar and navbar for every current sub-route. Profile and settings remain user-scoped server-rendered entry points. `/api/search` provides authenticated repository/finding/navigation discovery, and UploadThing's profile image router binds CDN uploads to the verified user.

The Prisma `User` model currently stores `bio` and JSON `settings` in addition to identity and OAuth fields. Settings contain `isolatedContainer` (default true), `autoOpenPRs` (default false), and `strictInvariants` (default true); the settings route also writes `strictTypeScript` as a compatibility alias. `User` has no `role` column; the profile "role" field edits `bio` (known gap). The root layout and globals enforce permanent dark mode, Hyper Crimson tokens, global crimson scrollbars, and view-level `pb-8` breathing room.

## Shared Real-Code Inspection and AI Grounding

Repository intelligence now shares `repo-file-tools` with Agent Studio and Sidebar Archaeologist. The boundary resolves owned repositories, lists verified paths, searches real source lines and findings, reads GitHub files in bounded ranges/batches, and constructs grounded context from package.json, graph edges, findings, and retrieved files. AI-inspected file lists are normalized by `tab-streamer` and drive simultaneous graph halos and file-tree expansion/highlighting.

The Sidebar Archaeologist receives eleven shared codebase/security/sandbox tools through `createSharedArchaeologyTools`, including `apply_security_fix_pr`, which only creates a pending approval card, and `verify_code_in_sandbox`, which accepts no free-form command. Agent Studio composes the shared set with nine Studio-only operations. Raw conversation history uses the latest 15 turns without compaction. Workspace search covers repositories, findings, scan jobs, and navigation, while universal search supports code, docs, general, and news modes.

## Security Watch and Hydrated Dashboard Telemetry

`VulnerabilityReport` adds a one-to-one user/repository security snapshot to Repository Intelligence. The dashboard SSR loader and `/api/dashboard` aggregate repository health, findings, ScanJobs, notifications, conversations, graph counts, and vulnerability reports into `DashboardCockpitData`. Security metrics are null-safe for unscanned repositories and include at-risk repositories, risk scores, and remediation action counts.

Security Watch runs asynchronous Next.js `after()` audits, while the durable Inngest modernization pipeline remains intact. `/api/modernize/stream/active` is an on-demand SSE stream for active ScanJobs: it emits `snapshot`, recovers stale RUNNING/QUEUED jobs after ten minutes without stage progress (`STALE_RUN_MS`), emits `idle` when no active jobs remain, and closes to avoid idle database-pool pressure. The dashboard carousel uses SSR `initialNowMs` and deferred client-clock synchronization to avoid hydration mismatches.

The authenticated GitHub webhook handles signed Dependabot/security/push events and schedules the same user-owned vulnerability audit. Repositories in "On Push" mode run one full 5-stage sweep per default-branch push instead. Security Watch and the dashboard share `graft:fetch-notifications` refresh events without replacing durable Notification history.

The active dashboard uses `initial data` from `getDashboardCockpitData` and refreshes through `/api/dashboard`. Active modernization work uses the `/api/modernize/stream/active` route with snapshot and idle events.
