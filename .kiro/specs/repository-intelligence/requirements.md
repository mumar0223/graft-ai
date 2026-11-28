# Requirements Document

## Introduction

Repository Intelligence is the user-scoped foundation for Graft's modernization engine. The current product includes the protected dashboard, user-relational Prisma models, the five-stage `modernizeRepository` pipeline whose Stage 2 parses real source files and writes repository scan counters and a deterministic health score, and the 3D architecture map. Revision-pinned isolated clones and durable source fingerprints remain planned requirements.

## Glossary

- **Repository**: A GitHub repository the user imported; every read and write is scoped to its owner's `userId`.
- **Source whitelist**: The `isStrictCode` rule that admits only real `.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.py`, `.go`, `.rs`, `.prisma`, and `package.json` files into graphs and file trees.
- **Codebase Doctor**: The helper (`lib/ai/codebase-doctor.ts`) that rebuilds the architecture graph and file tree from the real tree and reports the deterministic `computeHealthScore()` result; Gemini writes only a one-sentence summary.
- **Health score**: `100 − 4×codeFindings − 5×deprecatedPackages − 3×majorUpgrades − 1×minorPatchUpgrades`, clamped to 0–100 (`lib/automation/health-score.ts`).
- **Architecture graph**: The saved 3D node/edge graph; every node maps to a whitelisted path and has `x`, `y`, and `z` coordinates.
- **Unscanned**: A repository with `lastScanAt === null`; it never shows a health score or finding counts.
- **Map cache invalidation**: The `isOldMock` check that discards empty graphs, graphs with old mock names, or nodes missing `z`.
- **Webhook lifecycle**: Automatic registration, sync, and removal of the Graft GitHub webhook as repositories are imported, deleted, or disconnected.
- **Verified session**: The result of `getVerifiedSession()`; clients receive only the sanitized `toClientSession()` snapshot.

## Requirements

### Requirement 1: GitHub Connection and Repository Import
**User Story:** As an authenticated user, I want to connect my GitHub account and import authorized repositories via dedicated sub-pages, so that Graft monitors only repositories I own.

#### Acceptance Criteria
1. WHEN an authenticated Graft user without a connected GitHub account visits `/dashboard/connect` THE SYSTEM SHALL display a cardless connection CTA linking to `/api/auth/github`.
2. WHEN GitHub authorization completes THE SYSTEM SHALL exchange the authorization code, resolve the GitHub profile, and persist the access token and username on the verified user's PostgreSQL record.
3. WHEN a connected user visits `/dashboard/connect/import` THE SYSTEM SHALL fetch live authorized repositories from the GitHub API.
4. WHEN a user selects `Import & Monitor` THE SYSTEM SHALL persist the repository with `userId === session.user.id` and default active scan status.
5. WHEN a user toggles repository monitoring THE SYSTEM SHALL update `scanEnabled` through optimistic UI and persist the change to PostgreSQL.
6. WHEN a user requests repository data or mutation THE SYSTEM SHALL restrict the operation to records whose `userId` matches the verified session user.

### Requirement 2: Revision-Pinned Repository Tree
**User Story:** As a maintainer, I want a revision-pinned repository tree, so that scan results are reproducible.

Status: planned. Today Stage 2 reads the default-branch tree and file contents through the GitHub API and filters them with the source whitelist; it does not clone, pin a commit, or persist a commit identity. Criterion 2 is met by the whitelist.

#### Acceptance Criteria
1. WHEN a repository scan is dispatched THE SYSTEM SHALL clone the requested revision in an isolated workspace and persist the resolved commit identity.
2. WHEN a repository tree is ingested THE SYSTEM SHALL index eligible file paths and exclude secrets, dependency caches, generated output, and files outside the configured scan policy.
3. WHEN the same repository revision is ingested more than once THE SYSTEM SHALL reconcile equivalent scan state without creating duplicate user-scoped records.

### Requirement 3: Source Metadata and Fingerprints
**User Story:** As a modernization worker, I want source metadata and fingerprints, so that unchanged files can be skipped safely.

Status: partly built. Stage 2 parses supported JS/TS files with the TypeScript compiler API but stores no fingerprint (criterion 1 planned). Unreadable or oversized files are counted in the Stage 2 log and skipped (criterion 2). ScanJob status, stage logs, and timestamps are persisted (criterion 3).

#### Acceptance Criteria
1. WHEN a supported source file is encountered THE SYSTEM SHALL parse its syntax tree and persist a deterministic source fingerprint associated with the owning user and scan job.
2. WHEN a scan encounters an unreadable or unsupported file THE SYSTEM SHALL record a bounded non-secret diagnostic and continue processing other eligible files.
3. WHEN ingestion finishes THE SYSTEM SHALL persist a ScanJob status, counts, timestamps, and retry-safe failure information.

### Requirement 4: Deterministic Repository Health Score
**User Story:** As a dashboard user, I want a repository health score, so that I can prioritize modernization work.

#### Acceptance Criteria
1. WHEN a repository scan completes THE SYSTEM SHALL calculate a health score from the configured dependency and deprecation metrics.
2. WHEN a health score is calculated THE SYSTEM SHALL persist it on the user-owned repository with the scan timestamp.
3. WHEN the same scan input is evaluated again THE SYSTEM SHALL produce the same health score.
4. WHEN a scan could not read the repository's source tree THE SYSTEM SHALL leave `healthScore` and `lastScanAt` unchanged.

### Requirement 5: Session-Aware Entry Point
**User Story:** As a product user, I want a polished session-aware entry point, so that I can move from the public landing page into my cockpit.

#### Acceptance Criteria
1. WHEN the public landing page renders THE SYSTEM SHALL present the three implemented sections: the Agent Studio hero showcase, the four alternating capability cards, and the CTA footer. The modernization slider is not rendered.
2. WHEN the visitor scrolls beyond 20 pixels THE SYSTEM SHALL render the smaller frosted landing navbar without changing the browser URL.
3. WHEN an authenticated visitor selects the primary CTA THE SYSTEM SHALL route to `/dashboard`, and WHEN a guest selects it THE SYSTEM SHALL route to `/signup`.

### Requirement 6: Fast Session Hydration
**User Story:** As a returning user, I want session-aware repository navigation to hydrate quickly, so that the landing page and dashboard remain responsive while authentication stays server-authoritative.

#### Acceptance Criteria
1. WHEN a client session hook mounts THE SYSTEM SHALL request the sanitized `/api/auth/session` response and expose `isAuthenticated`, `user`, `isLoading`, and `mutate`.
2. WHEN the browser regains focus THE SYSTEM SHALL revalidate the client session without exposing the HTTP-only token.
3. WHEN a valid Layer 1 session cache entry exists THE SYSTEM SHALL return it immediately without a redundant PostgreSQL query.
4. WHEN the Layer 1 entry is missing or expired THE SYSTEM SHALL verify the `graft_session_token` against the PostgreSQL `Session` table.

### Requirement 7: Full-Width Repository Telemetry Cockpit
**User Story:** As an engineering operator, I want a full-width repository telemetry cockpit, so that I can understand codebase health without an AI chat surface consuming workspace space.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard` THE SYSTEM SHALL render a protected two-panel shell with a fixed 250px left sidebar and a flexible main analytics panel.
2. WHEN the dashboard renders repository telemetry THE SYSTEM SHALL show connected repositories, health scores, deprecation flags, nightly sweep status, and verified pull-request metrics.
3. WHEN a user views the repository table THE SYSTEM SHALL show branch, health score, flags, nightly cron state, last sweep, and available actions.
4. WHEN a dashboard route is accessed without a verified session THE SYSTEM SHALL redirect the user to `/login`.

### Requirement 8: Codebase Map and AI Archaeologist
**User Story:** As an authenticated repository maintainer, I want to explore a codebase architecture map and ask a grounded AI archaeologist questions, so that I can understand deprecated dependencies before starting migration work.

#### Acceptance Criteria
1. WHEN an authenticated user opens `/dashboard/codebase-map` without a `repo` query parameter THE SYSTEM SHALL render a two-column connected-repository intelligence grid with search, repository cards, inspection metrics, and an architecture-map action.
2. WHEN a user selects a repository THE SYSTEM SHALL update `?repo=<id>` through browser history without a full page reload and render the direct-background architecture canvas.
3. WHEN the architecture graph is active THE SYSTEM SHALL provide All Nodes, Deprecated Only, Controllers & Routes, and Root Configs filters, zoom/pan controls, a floating legend, and a node inspector.
4. WHEN the code-files view is active THE SYSTEM SHALL provide an icon-only back control, full-width file search, and a recursive file tree with deprecation and AI-inspecting indicators.
5. WHEN a selected repository is explored THE SYSTEM SHALL show a persistent footer with repository identity, branch, language, health score, and the repository's real sweep state (Scheduled, On every push, or Paused, from `scanEnabled` and `scanFrequency`) without overlapping on smaller screens.
6. WHEN the AI Archaeologist sidebar streams a response THE SYSTEM SHALL preserve accumulated text through the done event, persist conversation state, and show multi-agent tabs only when multiple sub-agents execute concurrently.
7. WHEN Markdown content renders in the AI explorer THE SYSTEM SHALL avoid invalid paragraph/pre nesting and support react-markdown v10 code-node behavior without hydration errors.

### Requirement 9: Real-Code 3D Architecture Graph
**User Story:** As a repository maintainer, I want a real-code 3D architecture graph and safe scan status, so that the map reflects source code without stale mocks or fabricated health metrics.

#### Acceptance Criteria
1. WHEN a repository map is generated THE SYSTEM SHALL use Three.js WebGL with transparent alpha rendering, OrbitControls, 3D spherical coordinates, and raycast hover/click interactions.
2. WHEN repository paths are scanned THE SYSTEM SHALL discard dotfiles, secrets, lockfiles, build folders, Markdown, media, and non-whitelisted extensions before creating file-tree or graph nodes.
3. WHEN a cached graph is absent, has no nodes, contains `.gitignore` or `checkout.tsx`, or has a node without `z` THE SYSTEM SHALL invalidate the cache and regenerate the graph.
4. WHEN a repository has `lastScanAt === null` THE SYSTEM SHALL display `Unscanned`, `Pending First AST Scan`, `Scan Queued`, or `—` instead of default health, flag, fixed, or timestamp values.
5. WHEN login or signup encounters Prisma `P1000`, `P1001`, `P1002`, `P1003`, or a database-reachability error THE SYSTEM SHALL return a human-friendly sanitized response without internal traces, paths, hostnames, or raw credentials.
6. WHEN the GitHub tree cannot be read THE SYSTEM SHALL produce an empty graph rather than sample paths, and SHALL keep a previously saved graph.

Known gap: graph edges are heuristic (community hubs and filename-based links), not real import edges.

### Requirement 10: Stable Route Namespaces and Account Controls
**User Story:** As a dashboard developer, I want stable route namespaces and account controls, so that repository intelligence remains reachable through the current cockpit architecture.

#### Acceptance Criteria
1. WHEN a user selects Codebase Map THE SYSTEM SHALL navigate to `/dashboard/codebase-map` and never the retired `/dashboard/map` path.
2. WHEN a user selects Migration Studio THE SYSTEM SHALL navigate to `/dashboard/migration-studio` and review links SHALL use `/dashboard/migration-studio/review`.
3. WHEN an authenticated user opens Profile or Settings THE SYSTEM SHALL render those views inside the persistent protected dashboard shell.
4. WHEN the command search returns navigation results THE SYSTEM SHALL include current cockpit paths and user-scoped repository/finding results only.
5. WHEN the root application renders THE SYSTEM SHALL use permanent dark mode, Hyper Crimson tokens, global crimson scrollbars, and standardized dashboard bottom padding.

### Requirement 11: Live Security and Pipeline Telemetry
**User Story:** As an engineering operator, I want live dashboard security and pipeline telemetry, so that I can act on vulnerable repositories without stale or fabricated status.

#### Acceptance Criteria
1. WHEN an authenticated user opens the dashboard THE SYSTEM SHALL hydrate real repository, ScanJob, finding, notification, Agent Studio, graph, and vulnerability summary data from PostgreSQL.
2. WHEN Security Watch scans run THE SYSTEM SHALL display audited/running/unscanned state, vulnerable packages, critical/high counts, upgrade/downgrade counts, code-impact counts, risk score, and at-risk repositories.
3. WHEN an active modernization job exists THE SYSTEM SHALL connect the Live Pipeline Carousel to on-demand SSE, recover stale jobs, emit snapshot/idle events, and close the stream when idle.
4. WHEN an authenticated user requests a vulnerability scan THE SYSTEM SHALL use Next.js `after()` for background execution without blocking the HTTP response.
5. WHEN a GitHub security webhook arrives THE SYSTEM SHALL verify its signature and trigger a user-owned background audit for the registered repository.

Security Watch persistence is represented by the `VulnerabilityReport` model and user-scoped `/api/vulnerabilities` routes. The hydrated dashboard source is `/api/dashboard`, and active pipeline progress is exposed through `/api/modernize/stream/active`.

### Requirement 20: Stable GitHub Identity and Webhook Lifecycle
**User Story:** As a developer with existing connected repositories, I need GitHub login and sign-up to reliably resolve to my existing account even if my GitHub handle or email changes, and I need repository webhooks to be automatically installed and cleaned up across all account lifecycles.

#### Acceptance Criteria

1. The database `User` model SHALL enforce `githubId String? @unique` for permanent GitHub numeric identity binding.
2. Logging in or signing up with GitHub SHALL prioritize `githubId` to prevent duplicate account creation and SHALL fall back to the verified primary email before creating a new user.
3. Disconnecting GitHub SHALL remove all Graft webhooks and reset `githubId`, `githubUsername`, and `githubAccessToken`.
4. Logging in, reconnecting, or importing repositories SHALL asynchronously reconcile missing webhooks for all active user-owned repositories without blocking the user response.
5. Deleting a repository SHALL delete its registered GitHub webhook before removing the database row.
6. The command palette SHALL display an instant Quick Navigation and Quick Actions list on open and query the backend only when characters are typed.
7. The dashboard navbar SHALL show `Connect GitHub` when disconnected and a connected-repository count pill plus `+ Connect Repo` when connected.
