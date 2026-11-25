# Design Document

## Overview

Repository Intelligence is the user-scoped ingestion foundation for Graft. The current codebase implements the user-relational Prisma schema, protected dashboard queries, repository and scan metadata, and registered Inngest ingestion and deprecation workflows. The public product shell is a four-section session-aware landing page with Hyper Crimson typography and navigation. GitHub OAuth and import, whitelisted source-tree scanning through the GitHub API, Codebase Doctor health scores, the 3D architecture map, and automatic webhooks are implemented. Revision-pinned cloning and per-file AST fingerprints remain future work.

## Architecture

A user connects GitHub through OAuth and imports repositories they own. Import registers the Graft webhook and saves the default 12:00 AM local schedule. The scanner reads the source tree through the GitHub API with a strict source whitelist, and the Codebase Doctor computes the health score and saves the 3D architecture graph and file tree on the repository. The Codebase Map, AI Archaeologist, and dashboard telemetry read those records through user-scoped routes.

```mermaid
flowchart LR
    OA["GitHub OAuth (3-tier identity resolution)"] --> IMP["Repository import"]
    IMP --> WH["Webhook registration"]
    IMP --> SCH["Default schedule"]
    IMP --> SC["Whitelisted tree scan"] --> DOC["Codebase Doctor"]
    DOC --> REPO[("Repository: health, graph, file tree")]
    REPO -->|"/api/repositories/[id]/map with isOldMock check"| MAP["Codebase Map and AI Archaeologist"]
    REPO --> DASH["Dashboard telemetry"]
```

- Graph nodes come only from whitelisted repository paths; synthetic nodes are never created.
- Repository lists load only the fields they show; a graph and file tree load only for the opened repository.
- An unscanned repository never shows a fabricated health score or counts.

## Components and Interfaces

### Protected Dashboard and Authorization

The dashboard and repository actions call `getVerifiedSession()` from `lib/auth/session.ts`. The verified user ID is required for every repository lookup and Inngest event. Authorization must complete before GitHub access.

### Repository Registration and Scanning

Repositories are created only by the authenticated Connect Repos import (`POST /api/repositories`), which sets the verified owner. Scanning runs in Stage 2 of the five-stage `modernizeRepository` pipeline: it reads the real repository structure, persists user-owned `DeprecationFinding` records with original and proposed code, and updates the health score and architecture graph through Codebase Doctor.

The earlier `ingestRepository` and `scanAstDeprecations` Inngest functions were removed. Nothing in the app sent their events, and they assigned unknown repositories to an arbitrary user and saved hardcoded sample findings.

### Landing and Session-Aware Navigation

Repository intelligence now shares the focused landing experience with the public product shell: a flagship Agent Studio hero, four alternating capability cards, and the upgraded CTA/footer. `components/navigation/landing-navbar.tsx` receives `getVerifiedSession()` output, switches between the 74px transparent and 72px frosted states, and uses five hashless power links for smooth scrolling.

### Interfaces

```text
RepositoryIngestionEvent {
  repositoryId: string
  owner: string
  repoName: string
  defaultBranch?: string
}

ScanJobResult {
  userId: string
  repositoryId: string
  scanJobId: string
  status: QUEUED | RUNNING | COMPLETED | FAILED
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

The health score is deterministic for identical metric inputs.

**Validates: Requirements 4.3**

### Property 5: Isolated Parse Failures

A parse failure for one file does not discard successful metadata for unrelated eligible files.

**Validates: Requirements 3.2**

### Property 6: Hashless Landing Navigation

Landing navigation scrolls without adding a hash fragment to the browser URL.

**Validates: Requirements 5.2**

## Error Handling

Authorization failures stop the workflow before clone. Clone and persistence failures produce retryable `ScanJob` failures with redacted diagnostics. Unsupported or unreadable files produce bounded file-level diagnostics and do not expose source contents. Workspace cleanup runs after success and failure. Duplicate ingestion events reconcile by repository, revision, scan, and path identity.

## Testing Strategy

Test authorization and user isolation with cross-user repository requests. Test the landing navbar at both scroll thresholds, verify the 1% dimension reduction, and assert that navigation leaves `window.location.hash` unchanged. Test the four landing sections, session-aware CTA routing, clean sans-serif font usage, and Hyper Crimson tokens. Test tree filtering, AST fingerprint determinism, health-score purity, retry reconciliation, and the Prisma cascade relations as the ingestion layer is expanded.

## Sequence

```mermaid
sequenceDiagram
    actor User
    participant Landing as Public Landing Page
    participant Auth as getVerifiedSession
    participant Dashboard
    participant Inngest
    participant Worker as Ingestion Worker
    participant Prisma

    User->>Landing: Open /
    Landing->>Auth: Check session
    Auth-->>Landing: Authenticated or guest state
    User->>Dashboard: Open dashboard or sign up
    Dashboard->>Auth: Verify graft_session_token
    Dashboard->>Prisma: Read user-scoped repositories
    Dashboard->>Inngest: Send repository.ingest
    Inngest->>Worker: Run registered ingestion steps
    Worker->>Prisma: Create ScanJob and persist findings
    Prisma-->>Dashboard: User-scoped scan status
```

## Runtime and Auth Enhancements

The runtime foundation now hardens the Prisma 7 adapter connection and session-aware client shell:

- `lib/prisma.ts` detects Neon connection strings, configures the `pg.Pool` with the configured SSL option, caps connections at 10, uses a 30-second idle timeout and 5-second connection timeout, registers an idle error listener, and reuses the pool in development.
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

The custom GitHub connection flow begins at `GET /api/auth/github`, requires a verified Graft session, and requests the implemented `repo`, `read:user`, and `user:email` scopes. `GET /api/auth/callback/github` exchanges the code at GitHub, reads the authenticated profile and primary email, then updates or creates the Graft user with `githubUsername` and `githubAccessToken`. The access token is a server-side credential used only for GitHub API calls.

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
    Connect->>OAuth: Redirect with repo, read:user, user:email scopes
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

The footer persists across graph and file views with `min-h-11 max-h-24 overflow-y-auto`, `flex-wrap`, and responsive truncation. Its left side contains repository name, full path, default branch, and language stack. Its right side contains a pulsing green `95% Health`-style badge and `Nightly AST Armed` status. The footer must remain readable and avoid overlap on smaller screens.

### Vertex AI Archaeologist

`AiChatSidebar` is grounded through `@ai-sdk/google-vertex` and Gemini 3.7 Flash. It uses a 380px open panel, a vertically centered sticking tab (`top-1/2 -translate-y-1/2`) that moves from the sidebar's `-left-5` edge to the right viewport edge when closed, and an in-sidebar `ChatHistorySheet` with `absolute inset-0 bg-black/65` so history never darkens the map canvas.

The sidebar exposes Conversation History and New Conversation controls without duplicate close buttons. Streaming text uses a local `accumulatedText` variable so the final done event cannot lose deltas through a stale React closure. `SwarmTabs` renders sub-agent tabs only when multiple sub-agents execute concurrently.

### Markdown and Hydration Safety

`MarkdownRenderer` is compatible with react-markdown v10 by detecting inline code with `!match && !rawCode.includes("\\n")`, unwrapping outer `pre` nodes, and rendering paragraph nodes as `<div className="my-1.5 leading-relaxed">`. This avoids invalid `<pre>` inside `<p>` nesting and prevents React 19/Next.js 16 hydration warnings.

## 3D Map, Scanner, Cache, and Auth Safety Contracts

### Source Whitelist

`repo-tree-scanner.ts` filters GitHub tree blobs before building the file tree or graph. Dotfiles and dot-directories, lockfiles, build/dependency/cache folders, Markdown, licenses, media, fonts, and source maps are rejected. Only TypeScript, JavaScript, Python, Prisma, and `package.json` source/config paths are eligible. Finding paths must pass the same validation before injection so a database finding cannot reintroduce a forbidden path.

### Cache Invalidation and Unscanned State

Both the map API and server map page apply `isOldMock`: absent or malformed node arrays, fewer than 15 nodes, `.gitignore`, `checkout.tsx`, or missing `z` invalidates persisted graph data. The API regenerates and persists a fresh graph; the page withholds invalid SSR cache data. A repository with `lastScanAt === null` receives no fabricated health or scan counts. The cockpit uses `Unscanned`, `Pending First AST Scan`, `Scan Queued`, and `—` placeholders.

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
        Prisma-->>Map: Graph with >=15 nodes and x/y/z coordinates
    else Old or missing graph
        Map->>API: Request authenticated map regeneration
        API->>Scanner: Fetch and whitelist real source paths
        Scanner-->>API: File tree, 3D nodes, and edges
        API->>Prisma: Persist graph, tree, health, and lastScanAt
        API-->>Map: Fresh graph data
    end
    Map->>Graph: Render transparent WebGL scene
    Graph-->>User: Orbit, hover, raycast focus, filters, and legend
    User->>AI: Ask repository question
    AI-->>Graph: Reviewed file paths and sub-agent state
```

## Modernization Pipeline Integration

Repository Intelligence now feeds a durable `repo/modernize.requested` workflow. Stage 1 audits the repository's ecosystem manifest, Stage 2 traverses real source structure and updates graph/file-tree state, and ScanJob stage logs preserve per-stage duration and tool calls for the Automation Console. The authenticated repository ID remains the ownership boundary for every trigger and stream request.

`/api/modernize/stream` provides a user-scoped SSE projection of ScanJob stage changes. The automation views consume that stream for the repository overview, schedule page, and full pipeline diagnostics without browser-side interval polling. The pipeline can surface dependency audit output, AST/Doctor findings, Vertex codemod output, syntax-invariant verification, and GitHub branch-head metadata while future branch mutation and PR reconciliation remain separate gates.

## Current Cockpit Route and Account Architecture

The active cockpit route hierarchy uses `/dashboard/codebase-map`, `/dashboard/migration-studio`, `/dashboard/migration-studio/review`, `/dashboard/profile`, and `/dashboard/settings`. Retired map/migrations route directories are not part of the current architecture.

The persistent dashboard shell mounts the fixed sidebar and navbar for every current sub-route. Profile and settings remain user-scoped server-rendered entry points. `/api/search` provides authenticated repository/finding/navigation discovery, and UploadThing's profile image router binds CDN uploads to the verified user.

The Prisma `User` model currently stores `bio` and JSON `settings` in addition to identity and OAuth fields. Settings contain `isolatedContainer`, `autoOpenPRs`, and `strictTypeScript` with dark/crimson defaults. The root layout and globals enforce permanent dark mode, Hyper Crimson tokens, global crimson scrollbars, and view-level `pb-8` breathing room.

## Shared Real-Code Inspection and AI Grounding

Repository intelligence now shares `repo-file-tools` with Agent Studio and Sidebar Archaeologist. The boundary resolves owned repositories, lists verified paths, searches real source lines and findings, reads GitHub files in bounded ranges/batches, and constructs grounded context from package.json, graph edges, findings, and retrieved files. AI-inspected file lists are normalized by `tab-streamer` and drive simultaneous graph halos and file-tree expansion/highlighting.

The Sidebar Archaeologist receives eleven shared codebase/security/sandbox tools through `createSharedArchaeologyTools`; the guarded security-fix writer and sandbox command input remain gated and must be withheld from Sidebar requests where appropriate. Agent Studio composes the shared set with nine Studio-only operations. Raw conversation history uses the latest 15 turns without compaction. Workspace search covers repositories, findings, scan jobs, and navigation, while universal search supports code, docs, general, and news modes.

## Security Watch and Hydrated Dashboard Telemetry

`VulnerabilityReport` adds a one-to-one user/repository security snapshot to Repository Intelligence. The dashboard SSR loader and `/api/dashboard` aggregate repository health, findings, ScanJobs, notifications, conversations, graph counts, and vulnerability reports into `DashboardCockpitData`. Security metrics are null-safe for unscanned repositories and include at-risk repositories, risk scores, and remediation action counts.

Security Watch runs asynchronous Next.js `after()` audits, while the durable Inngest modernization pipeline remains intact. `/api/modernize/stream/active` is an on-demand SSE stream for active ScanJobs: it emits `snapshot`, recovers stale RUNNING/QUEUED jobs after three minutes, emits `idle` when no active jobs remain, and closes to avoid idle database-pool pressure. The dashboard carousel uses SSR `initialNowMs` and deferred client-clock synchronization to avoid hydration mismatches.

The authenticated GitHub webhook handles signed Dependabot/security/push events and schedules the same user-owned vulnerability audit. Repositories in "On Push" mode run one full 5-stage sweep per default-branch push instead. Security Watch and the dashboard share `graft:fetch-notifications` refresh events without replacing durable Notification history.

The active dashboard uses `initial data` from `getDashboardCockpitData` and refreshes through `/api/dashboard`. Active modernization work uses the `/api/modernize/stream/active` route with snapshot and idle events.
