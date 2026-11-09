# Design Document

## Overview

Repository Intelligence is the user-scoped ingestion foundation for Graft. The current codebase implements the user-relational Prisma schema, protected dashboard queries, repository and scan metadata, and registered Inngest ingestion and deprecation workflows. The public product shell is a four-section session-aware landing page with Hyper Crimson typography and navigation. Revision-pinned cloning, file indexing, AST fingerprints, and durable health-score computation remain the next implementation layer.

## Components and Interfaces

### Protected Dashboard and Authorization

The dashboard and repository actions call `getVerifiedSession()` from `lib/auth/session.ts`. The verified user ID is required for every repository lookup and Inngest event. Authorization must complete before GitHub access.

### Repository Ingestion Function

The registered `ingestRepository` Inngest function accepts repository identity, owner, repository name, and default branch. It creates or reconciles a `Repository`, creates a user-owned `ScanJob`, and dispatches the AST scan event.

### AST Deprecation Workflow

The registered `scanAstDeprecations` function reads the repository context, persists `DeprecationFinding` records with original and proposed code, marks the scan job complete, and updates repository deprecation counters. Full source-tree AST traversal remains a future implementation task.

### Landing and Session-Aware Navigation

`app/page.tsx` renders the hero and dual-window showcase, three-card capability pipeline, live modernization slider, and CTA footer. `components/navigation/landing-navbar.tsx` receives `getVerifiedSession()` output, switches between the 74px transparent and 72px frosted states, and uses programmatic smooth scrolling without hash mutation.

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

- Every repository, scan job, and finding returned to a user has a `userId` equal to the verified session user.
- An unauthorized repository cannot reach clone, parse, or persistence steps.
- Reprocessing the same repository revision produces equivalent scan metadata and fingerprints.
- The health score is deterministic for identical metric inputs.
- A parse failure for one file does not discard successful metadata for unrelated eligible files.
- Landing navigation scrolls without adding a hash fragment to the browser URL.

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
- `DashboardSidebar` is fixed at 250px with the `#0B070E` surface, `#261829` border, Workspace and Manage navigation groups, Worker Engine Ready state, user profile card, and sign-out action.
- `DashboardNavbar` is 64px high with a frosted obsidian surface, command search, connected-repository badge, Run AST Sweep action, and avatar chip. It intentionally has no Neon or Inngest status badges.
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
