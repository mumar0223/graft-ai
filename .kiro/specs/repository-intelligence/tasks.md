# Implementation Plan

## Overview

Implementation plan for repository intelligence: GitHub OAuth and import, whitelisted source scanning, Codebase Doctor health scores, the 3D architecture map with the AI Archaeologist, and live dashboard telemetry. Checked tasks are built; unchecked tasks are the roadmap.

## Tasks

- [x] 1. Implement the user-relational persistence boundary.
  - [x] 1.1 Relate `User`, `Session`, `Repository`, `ScanJob`, and `DeprecationFinding` through required `userId` ownership.
  - [x] 1.2 Configure cascade cleanup and repository health metadata.
- [x] 2. Implement the protected dashboard integration.
  - [x] 2.1 Require verified sessions for dashboard access.
  - [x] 2.2 Scope repository queries to the verified user.
- [x] 3. Implement the repository ingestion workflow boundary.
  - [x] 3.1 Register `ingestRepository` and initialize user-owned `ScanJob` records. (Retired: removed because nothing sent its event; the Connect Repos import creates repositories.)
  - [x] 3.2 Register `scanAstDeprecations` and persist `DeprecationFinding` review fields. (Retired: Stage 2 of the pipeline persists findings.)
  - [x] 3.3 Register `nightlyModernizationCron` at `0 0 * * *`.
- [x] 4. Implement the public product shell and session-aware navigation.
  - [x] 4.1 Keep the focused three-part landing page with the Agent Studio hero, four alternating capability cards, upgraded CTA, and dark footer.
  - [x] 4.2 Implement the scroll-reactive landing navbar with five single-word power links and exact 74px-to-72px and 1280px-to-1265px states.
  - [x] 4.3 Use programmatic smooth scrolling without URL hash mutation.
  - [x] 4.4 Enforce Geist sans-serif typography and the Hyper Crimson Deep Obsidian token system.
- [x] 5. Implement authentication and session foundations.
  - [x] 5.1 Provide signup, login, logout, and session endpoints with `/login` and `/signup` pages.
  - [x] 5.2 Provide the five-minute Layer 1 cache, PostgreSQL Layer 2 verification, secure cookie, and PBKDF2 password hashing.
- [x] 6. Implement repository registration and delegated GitHub authorization.
  - [x] 6.1 Validate GitHub ownership and initiate GitHub App user authorization with a one-time `state` cookie checked in the callback.
  - [x] 6.2 Exchange the authorization code in the callback and persist the access token securely to `User.githubAccessToken`.
  - [x] 6.3 Implement `/api/github/repos` live proxy and `/api/repositories` user-scoped CRUD endpoints.
  - [x] 6.4 Implement dedicated `/dashboard/connect` and `/dashboard/connect/import` sub-pages with zero mock repository data.
  - [x] 6.5 Authorize first, then send users with no installation of the Graft GitHub App to its install page (`hasGitHubAppInstallation()`, `GITHUB_APP_SLUG`); never trust `installation_id`; list Import repositories from the App's installations (`listGitHubReposForUser()`); add `+ Install on more repositories` (new tab), `Refresh list`, and an install empty state; point push-error toasts at `/api/github/install`.
- [ ] 7. Implement repository webhooks and revision-pinned ingestion.
  - [x] 7.1 Verify webhook signatures and dispatch user-scoped sweeps.
  - [ ] 7.2 Clone, filter, index, and fingerprint repository files in an isolated workspace. (Files are read from the GitHub tree and contents APIs, whitelisted, and parsed in Stage 2; there is no isolated clone or file fingerprint yet.)
- [x] 8. Implement health-score calculation and durable scan reconciliation.
  - [x] 8.1 Calculate and persist deterministic health scores. (Built: `computeHealthScore()` in `lib/automation/health-score.ts` subtracts fixed weights per counted problem; Stage 2 persists it only when the real tree was read, and Gemini writes only a one-sentence summary. Found by spec-auditor.)
  - [x] 8.2 Add retry-safe diagnostics and dashboard progress history.

- [x] 9. Harden the shared database and session runtime.
  - [x] 9.1 Configure the Neon-aware PostgreSQL pool with SSL, max 10 connections, timeouts, and idle-error handling.
  - [x] 9.2 Add the immediate Layer 1 `getVerifiedSession()` fast path.
  - [x] 9.3 Add `useSession()` mount and window-focus hydration with `mutate()`.
  - [x] 9.4 Wire session-aware landing navigation and CTA controls.
  - [x] 9.5 Add P1000 handling at login and signup API boundaries.

- [x] 10. Implement the dashboard telemetry shell.
  - [x] 10.1 Replace the old multi-column cockpit with a fixed 250px sidebar and full-width main analytics panel.
  - [x] 10.2 Implement the Workspace and Manage sidebar navigation groups with profile and sign-out controls.
  - [x] 10.3 Implement the 64px command navbar with connected repository telemetry and the `+ Connect Repo` action.
  - [x] 10.4 Implement global health, repository metrics, analytics charts, and repository/deprecation tables.
  - [x] 10.5 Remove the right sidebar, AI chat controls, model badges, and Neon/Inngest header badges.

- [x] 11. Implement the dashboard repository-management sub-pages.
  - [x] 11.1 Keep the parent dashboard layout as the persistent sidebar and navbar shell.
  - [x] 11.2 Add the cardless disconnected GitHub state and full-width connected repository list.
  - [x] 11.3 Add live search and optimistic monitoring switches backed by the repository API.
  - [x] 11.4 Add the full-width import sub-page with inline back navigation and live repository cards.
  - [x] 11.5 Center dashboard page content with `w-full max-w-6xl mx-auto`.

- [x] 12. Implement Codebase Map, Interactive Architecture Graph & Multi-Agent AI Archaeologist Explorer.
  - [x] 12.1 Implement the two-phase Codebase Map flow at `/dashboard/codebase-map`: Phase 1 repository intelligence grid with two-column search/list and inspection metrics, and Phase 2 selected `?repo=<id>` architecture explorer with zero-reload URL synchronization.
  - [x] 12.2 Remove top breadcrumb bars and wrapper card borders from the map canvas so it sits directly on the `#09060C` background with a radial neon dotted grid and full available space.
  - [x] 12.3 Implement floating Architecture Graph and Code Files controls with icon-only back buttons, title/search controls, and node filter pills.
  - [x] 12.4 Implement the collapsible bottom-left Legend accordion with scrollable `max-h-48 overflow-y-auto` entries for Healthy Module, Utility/Helper, Root Config, Deprecated API, AI Inspecting, and Dependency Call Edges.
  - [x] 12.5 Implement the persistent repository footer with repository identity, branch, language, health badge, the real sweep state from `describeSweepState()` (Scheduled, On every push, or Paused), `min-h-11 max-h-24 overflow-y-auto`, and flex wrapping.
  - [x] 12.6 Implement the multi-agent Vertex AI Archaeologist sidebar with `@ai-sdk/google-vertex` and Gemini 3.7 Flash, conversation history, new conversation, sticking edge tabs, sidebar-confined history sheet, accumulated streaming text, and conditional SwarmTabs.
  - [x] 12.7 Harden React 19 and Next.js 16 Markdown/HTML hydration with react-markdown v10-safe code detection, unwrapped pre nodes, and div paragraph blocks.

- [ ] 13. Harden the 3D Codebase Architecture Map, AST scanner, cache invalidation, unscanned metrics, and auth error shield.
  - [x] 13.1 Implement hardware-accelerated 3D WebGL architecture visualization using Three.js and OrbitControls.
  - [x] 13.2 Implement real-time 3D raycasting hover tooltips and camera click-to-focus.
  - [x] 13.3 Implement strict real-code path filtering that eliminates `.gitignore`, lockfiles, build output, media, and synthetic symbol spam. (Real tree paths and injected finding paths pass the same `isStrictCode` whitelist; an unreadable tree gives an empty graph. Found by spec-auditor.)
  - [x] 13.4 Implement automated PostgreSQL cache invalidation for outdated/mock graph schemas, including empty graphs and missing `z` coordinates.
  - [x] 13.5 Implement zero-hardcoded metrics for newly imported repositories with `Unscanned` and em-dash states. (Built: only Stage 2 writes `lastScanAt`, after reading the real tree; the trigger, webhook, scheduled sweep, and map routes no longer set it. Unscanned repositories show `Unscanned` in the automations overview and Agent Studio selector; the schema default `healthScore` 95 is never shown while `lastScanAt` is null on those surfaces. Found by spec-auditor.)
  - [x] 13.6 Implement dual-layer auth error sanitization shielding internal stack traces, paths, hostnames, and raw database diagnostics.
  - [ ] 13.7 Build graph edges from real imports. (Edges are community-hub and filename heuristics in `build3DArchitectureGraph()`; Stage 2's `importersByPackage` is the starting point.)

- [x] 14. Integrate real-time modernization orchestration with repository intelligence.
  - [x] 14.1 Persist five-stage ScanJob progress from dependency auditing through PR-generation metadata.
  - [x] 14.2 Stream authenticated stage snapshots and completion through the modernization SSE endpoint.
  - [x] 14.3 Connect repository-owned automation overview, schedule, and pipeline views to the durable workflow.
  - [x] 14.4 Preserve user-scoped repository ownership on trigger, stream, schedule, and status operations.

- [x] 15. Integrate Migration Studio repository intelligence and notification outcomes.
  - [x] 15.1 Expose real user-owned findings, ScanJobs, health state, and PR statuses to Migration Studio.
  - [x] 15.2 Persist architecture/scan completion and failure notifications for the authenticated repository owner.
  - [x] 15.3 Stream targeted ScanJob progress without exposing another user's job by repository or job identifier.

- [x] 16. Implement profile, settings, global search, upload, and finalized cockpit infrastructure.
  - [x] 16.1 Synchronize the active Codebase Map and Migration Studio route namespaces and retire legacy route references.
  - [x] 16.2 Add protected Developer Profile view with editable identity/role, read-only OAuth fields, telemetry, crop, and UploadThing CDN avatar flow. (The "role" field edits `bio`; `User` has no `role` column yet.)
  - [x] 16.3 Add protected Settings view with debounced `isolatedContainer`, `autoOpenPRs`, and `strictInvariants` persistence, accepting `strictTypeScript` as a compatibility alias.
  - [x] 16.4 Add Cmd/Ctrl+K and click-open command search across user-owned repositories, findings, and navigation.
  - [x] 16.5 Lock the application to permanent dark Hyper Crimson mode with global crimson scrollbars and standardized `pb-8` dashboard rhythm.

- [x] 17. Refine Agent Studio repository intelligence interactions.
  - [x] 17.1 Persist in-chat repository confirmation across reloads. (The detail card now shows real counters written by Stage 2, and unscanned repositories show `Unscanned` with zero counts instead of a default score. Found by spec-auditor.)
  - [x] 17.2 Stream Codebase Doctor topology and a dependency-only health estimate into a dedicated architecture Swarm Tab. (Open: the tab does not count code findings or reuse the saved Stage 2 score, and its edge label and next-step bullets are fixed text. Found by spec-auditor.)
  - [x] 17.3 Preserve user-owned conversation, repository selector, and notification presentation boundaries.

- [x] 18. Integrate grounded shared repository inspection into Repository Intelligence.
  - [x] 18.1 Ground sub-agents with real file reads, source searches, findings, graph edges, and bounded context ranges.
  - [x] 18.2 Highlight all AI-inspected graph nodes and file-tree paths through shared normalized file matching.
  - [x] 18.3 Preserve user-scoped workspace search, raw conversation history, and sanitized background dispatch errors.

- [x] 19. Integrate Security Watch and hydrated dashboard intelligence.
  - [x] 19.1 Persist user-owned VulnerabilityReport snapshots and security counters.
  - [x] 19.2 Add OSV-backed asynchronous scans, risk summaries, at-risk repository detail, and safe-fix PR handoff.
  - [x] 19.3 Add signed GitHub vulnerability/push webhook-triggered audits.
  - [x] 19.4 Hydrate the dashboard with real SSR cockpit data and on-demand refresh.
  - [x] 19.5 Add active-job SSE snapshot/idle stream, stale-job recovery, and hydration-safe Live Pipeline Carousel timers.

- [x] 20. Implement immutable OAuth identity resolution, universal webhook auto-lifecycle, and navbar/command search telemetry.
  - [x] 20.1 Retire legacy Better-Auth handlers and route authentication through native dual-layer session verification.
  - [x] 20.2 Add `githubId String? @unique` to `User`, preserve existing account ownership, and implement three-tier identity resolution in `/api/auth/callback/github`.
  - [x] 20.3 Implement `lib/github/webhook-registrar.ts` with autonomous webhook registration, removal, and multi-repository synchronization.
  - [x] 20.4 Wire background webhook reconciliation into OAuth login, sign-up, reconnect, and repository import.
  - [x] 20.5 Wire webhook cleanup into single-repository deletion and full account disconnection.
  - [x] 20.6 Add the instant fixed Quick Navigation and Quick Actions list to Command Search, with dynamic search only after user input.
  - [x] 20.7 Add dynamic GitHub connection state to `DashboardNavbar`, toggling between `Connect GitHub` and the connected-repository count pill.
- [x] 21. Load map and dashboard data on demand.
  - [x] 21.1 Load the graph and file tree only for the opened repository and count findings and graph nodes in Postgres.
  - [x] 21.2 Show accurate dashboard telemetry: deduplicated findings, real pull-request counts, uncapped run totals, local-day timeline, and the real next run. (The outdated-dependency total now reads `outdatedDepsCount`, which Stage 2 writes every run. Open: a push with explicit files marks every open finding in a pushed file as PR_OPENED, in `lib/github/push-pr.ts`. Found by spec-auditor.)

- [x] 22. Scope Sidebar Archaeologist conversations to one repository.
  - [x] 22.1 Make `Conversation.repositoryId` required with cascade delete and a `userId, repositoryId, updatedAt` index.
  - [x] 22.2 Require `repositoryId` on the list and detail routes, and verify repository ownership before `/api/ai/stream` or `POST /api/ai/chats` creates or continues a conversation.
  - [x] 22.3 Fetch only the current repository's history in `ChatHistorySheet`, keep the sidebar cache per repository, and show No conversation found with Start new chat for a foreign `chatId`.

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
        "2.2"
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
        "4.3",
        "4.4"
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
        "6.2",
        "6.3",
        "6.4",
        "6.5"
      ]
    },
    {
      "id": 6,
      "tasks": [
        "7.1",
        "7.2"
      ]
    },
    {
      "id": 7,
      "tasks": [
        "8.1",
        "8.2"
      ]
    },
    {
      "id": 8,
      "tasks": [
        "9.1",
        "9.2",
        "9.3",
        "9.4",
        "9.5"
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
        "12.6",
        "12.7"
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
        "13.7"
      ]
    },
    {
      "id": 13,
      "tasks": [
        "14.1",
        "14.2",
        "14.3",
        "14.4"
      ]
    },
    {
      "id": 14,
      "tasks": [
        "15.1",
        "15.2",
        "15.3"
      ]
    },
    {
      "id": 15,
      "tasks": [
        "16.1",
        "16.2",
        "16.3",
        "16.4",
        "16.5"
      ]
    },
    {
      "id": 16,
      "tasks": [
        "17.1",
        "17.2",
        "17.3"
      ]
    },
    {
      "id": 17,
      "tasks": [
        "18.1",
        "18.2",
        "18.3"
      ]
    },
    {
      "id": 18,
      "tasks": [
        "19.1",
        "19.2",
        "19.3",
        "19.4",
        "19.5"
      ]
    },
    {
      "id": 19,
      "tasks": [
        "20.1",
        "20.2",
        "20.3",
        "20.4",
        "20.5",
        "20.6",
        "20.7"
      ]
    },
    {
      "id": 20,
      "tasks": [
        "21.1",
        "21.2"
      ]
    },
    {
      "id": 21,
      "tasks": [
        "22.1",
        "22.2",
        "22.3"
      ]
    }
  ]
}
```
