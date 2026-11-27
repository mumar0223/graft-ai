# Requirements Document

## Introduction

Dependency Modernization detects obsolete dependencies and source patterns across Pages Router code, React 19 hook usage, Next.js 16 migrations, and Prisma 7 syntax. The current product includes the user-relational `DeprecationFinding` model, reviewable original/proposed code fields, Stage 2 of the `modernizeRepository` pipeline as the finding producer (TypeScript compiler API rules `react/dom-render`, `next/router-in-app-dir`, and `node/new-buffer`), repository counters written by Stage 2 every run, four alternating landing capability showcases, and an upgraded CTA/footer surface. Pages Router, React 19 hook, and Prisma 7 visitors, severity, and lockfile resolution remain planned.

## Glossary

- **DeprecationFinding**: A user-owned record of one outdated or deprecated package or symbol, with `originalCode` and `proposedCode` for review.
- **Manifest**: A dependency file the scanner reads: `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, or `go.mod`.
- **Drift**: The major, minor, or patch gap between a declared version and the latest registry release.
- **OSV**: The OSV.dev vulnerability database used to find known CVEs for each package version.
- **VulnerabilityReport**: The one-per-repository, user-owned record of the latest Security Watch audit.
- **Pre-check**: `applySecurityFixesWithPreCheck()`, which re-reads live GitHub state so already-patched packages and duplicate security PRs are skipped.
- **Pre-push gate**: `verifyAndSelfHealWithE2B()`, which must pass before any remediation branch or commit is written.
- **NEWS / RELEASE_ADVISORY card**: Live security news versus package-specific release advisories; they are stored and rendered separately.

## Requirements

### Requirement 1: Pages Router API Detection
**User Story:** As a maintainer, I want Pages Router APIs detected, so that legacy Next.js code has a clear migration path.

#### Acceptance Criteria
1. WHEN a user-owned repository scan includes a Pages Router file THE SYSTEM SHALL detect configured legacy Pages Router APIs and persist file and location evidence.
2. WHEN a Pages Router finding is created THE SYSTEM SHALL assign the matching rule identity, severity, and migration guidance.
3. WHEN a user requests a Pages Router finding THE SYSTEM SHALL return it only if its `userId` matches the verified session user.

### Requirement 2: React 19 Hook Rule Checks
**User Story:** As a React developer, I want hook usage checked against React 19 rules, so that breaking behavior is identified before upgrade.

#### Acceptance Criteria
1. WHEN a source file uses a React hook pattern incompatible with the configured React 19 baseline THE SYSTEM SHALL create a finding with the matching rule and migration guidance.
2. WHEN a React hook pattern is unsupported or ambiguous THE SYSTEM SHALL create a review-required result and SHALL NOT propose an automatic transformation.
3. WHEN the same source revision is scanned repeatedly THE SYSTEM SHALL reconcile equivalent React findings instead of duplicating active findings.

### Requirement 3: Prisma 7 Syntax Detection
**User Story:** As a database developer, I want Prisma 7 syntax changes detected, so that schema and client migrations have precise source evidence.

#### Acceptance Criteria
1. WHEN a Prisma schema or client usage is incompatible with Prisma 7 THE SYSTEM SHALL create a finding with the relevant source location and compatibility explanation.
2. WHEN a Prisma finding is created THE SYSTEM SHALL persist `originalCode` and `proposedCode` on `DeprecationFinding` without modifying source files.
3. WHEN a manifest or lockfile contains an incompatible Prisma dependency THE SYSTEM SHALL report the package, current resolution, target baseline, and reconciliation status.

### Requirement 4: Stable and Complete Findings
**User Story:** As a reviewer, I want stable and complete findings, so that every proposed modernization can be evaluated safely.

#### Acceptance Criteria
1. WHEN a rule matches source syntax THE SYSTEM SHALL assign a configured severity and stable rule identity to the user-owned finding. (Planned: stable rule IDs exist on scanner hits, but `DeprecationFinding` has no `ruleId` or severity column yet.)
2. WHEN a finding is persisted THE SYSTEM SHALL include bounded source evidence, file location, and the applicable migration rule.
3. WHEN syntax is unsupported or ambiguous THE SYSTEM SHALL preserve the source unchanged and mark the finding for review.

### Requirement 5: Modernization Pipeline Preview
**User Story:** As a product user, I want to understand the modernization pipeline before scanning, so that I can evaluate the proposed transformation.

#### Acceptance Criteria
1. WHEN the landing page renders THE SYSTEM SHALL show the flagship Agent Studio hero, four alternating capability showcases, the upgraded CTA card, and the multi-column dark footer with trust verification badges.
2. WHEN a repository is swept THE SYSTEM SHALL persist findings from Stage 2 of the `modernizeRepository` pipeline with per-repository concurrency.
3. WHEN a finding is shown for migration review THE SYSTEM SHALL retain its `originalCode` and `proposedCode` values.

### Requirement 6: Real-Time Session State in Review UI
**User Story:** As a user reviewing modernization findings, I want the client UI to reflect session changes in real time, so that migration actions always use the current authentication state.

#### Acceptance Criteria
1. WHEN the landing navbar or a primary CTA mounts THE SYSTEM SHALL hydrate through `useSession()` and render the current authenticated or guest action.
2. WHEN the browser window regains focus THE SYSTEM SHALL refresh the session state before changing protected navigation actions.
3. WHEN the database pool encounters an idle client error THE SYSTEM SHALL route the error through the registered pool listener without an unhandled process rejection.
4. WHEN a Neon connection string is configured THE SYSTEM SHALL create the Prisma PostgreSQL pool with the configured Neon SSL option and bounded lifecycle settings.

### Requirement 7: Deprecation Analytics Cockpit
**User Story:** As a modernization reviewer, I want deprecation analytics and audit rows in one cockpit, so that I can prioritize flagged syntax and replacement targets.

#### Acceptance Criteria
1. WHEN the dashboard renders modernization telemetry THE SYSTEM SHALL show the four metric cards for connected repositories, active deprecations, nightly sweeps, and verified pull requests.
2. WHEN the dashboard renders analytics THE SYSTEM SHALL show a seven-day flagged-versus-resolved bar chart and a stack distribution breakdown.
3. WHEN a discovered deprecation is displayed THE SYSTEM SHALL show its file and line, deprecated syntax, modern target, severity, and PR status. (Severity is planned; the table shows the other fields today.)
4. WHEN the dashboard renders infrastructure status THE SYSTEM SHALL omit AI chat controls, model badges, and `NEON CONNECTED` or `INNGEST RUNNING` badges.

### Requirement 10: Multi-Ecosystem Dependency Audit
**User Story:** As a maintainer of a polyglot repository, I want dependencies audited across supported ecosystems, so that version drift and registry deprecations are visible before modernization work begins.

#### Acceptance Criteria
1. WHEN a repository contains `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, or `go.mod` THE SYSTEM SHALL detect the first supported manifest and parse its dependency declarations.
2. WHEN dependencies are discovered THE SYSTEM SHALL query the matching npm, PyPI, crates.io, or Go Proxy registry in batches of 15 with concurrent requests within each batch.
3. WHEN registry responses are received THE SYSTEM SHALL classify each dependency as major, minor, patch, or current drift and record official deprecation or yank notices.
4. WHEN an audit completes THE SYSTEM SHALL report dependency totals, outdated and major counts, deprecation counts, logs, tool calls, duration milliseconds, and formatted duration.
5. WHEN no supported manifest is present THE SYSTEM SHALL return a completed empty audit with an explicit no-manifest log rather than fabricate dependencies.

### Requirement 11: OSV Vulnerability Intelligence
**User Story:** As a repository maintainer, I want OSV-backed vulnerability intelligence with safe version and source-impact recommendations, so that security updates do not blindly break application code.

#### Acceptance Criteria
1. WHEN an authenticated user scans repositories THE SYSTEM SHALL persist one user-owned VulnerabilityReport per repository with status, manifest/ecosystem, package counters, risk score, packages, advisory news, error, and scannedAt.
2. WHEN a supported dependency is audited THE SYSTEM SHALL query OSV.dev and the matching live registry, normalize severity, and classify safe UPGRADE, DOWNGRADE, KEEP, or NONE action.
3. WHEN a package action may affect source code THE SYSTEM SHALL inspect real source references and classify CODE_UPDATE_REQUIRED or LEAVE_CODE_AS_IS with grounded affected locations.
4. WHEN an authenticated user opens Security Watch or a repository detail page THE SYSTEM SHALL show vulnerability, severity, action, code-impact, and advisory-news data only for repositories owned by that user.
5. WHEN a user explicitly applies a safe security fix THE SYSTEM SHALL route the manifest/source changes through the live pre-check and the shared GitHub PR engine and create a user-owned success notification. (Known gap: `requirements.txt`, `go.mod`, and TOML edits still use line-level regex.)
6. WHEN a GitHub Dependabot, vulnerability-alert, push, or ping webhook is received THE SYSTEM SHALL verify the configured HMAC signature and schedule an after-based user-owned audit; a push to the default branch of a repository in "On Push" mode SHALL instead dispatch exactly one full 5-stage sweep per commit.

### Requirement 12: Permission-Resilient Remediation Pull Requests
**User Story:** As a security-conscious maintainer, I want remediation PRs to survive GitHub permission differences, so that safe fixes work for both directly writable repositories and read-only upstream repositories.

#### Acceptance Criteria
1. WHEN the authenticated GitHub token lacks write permission on the repository (a missing classic `repo` scope, or a GitHub App that is not installed on it or lacks Contents/Pull requests write) or is expired THE SYSTEM SHALL return a sanitized permission response and identify when reconnecting GitHub or installing the App is required.
2. WHEN a GitHub App user token returns an empty `x-oauth-scopes` header THE SYSTEM SHALL decide write access from the repository's `permissions.push` instead of rejecting the token.
3. WHEN the user can read but not push to the upstream repository THE SYSTEM SHALL create or reuse an authorized user fork, wait for its default branch to initialize, write only to that fork, and open a cross-repository Pull Request.
4. WHEN the fork, branch head, or Pull Request operation fails THE SYSTEM SHALL stop without broadening authorization and SHALL NOT expose raw GitHub response bodies, tokens, or provider traces.
5. WHEN a security fix is requested THE SYSTEM SHALL re-check the live manifest and open Pull Requests before writing, and SHALL skip an already-patched target or duplicate security PR.
6. WHEN a security write is requested through an AI tool THE SYSTEM SHALL show a pending PR approval card and write to GitHub only after the user's server-verified Approve click; scans, audits, recommendations, and generated diffs SHALL NOT write to GitHub.

### Requirement 13: Zero-Layout-Shift Operation Feedback
**User Story:** As a user running scans, I want operation feedback that does not move the interface, so that Security Watch errors and remediation outcomes remain easy to act on.

#### Acceptance Criteria
1. WHEN a scan, reconnect, fork, PR, pipeline, schedule-save, or sign-in operation reports feedback THE SYSTEM SHALL render `FloatingToast` as a fixed overlay without changing document layout flow.
2. WHEN the toast is SUCCESS, ERROR, or INFO THE SYSTEM SHALL use the corresponding emerald, rose, or Hyper Crimson severity palette and expose a dismiss action.
3. WHEN an action link is external THE SYSTEM SHALL allow only HTTP(S) URLs and render `target="_blank" rel="noopener noreferrer"`.
4. WHEN a toast contains a sanitized action URL THE SYSTEM SHALL preserve it long enough for the user to follow it, then auto-dismiss using the operation-aware timeout.

### Requirement 14: Security News and Release Advisories
**User Story:** As a maintainer, I want current security news separated from release advisories, so that I can distinguish ecosystem context from package-specific remediation.

#### Acceptance Criteria
1. WHEN Security Watch receives live articles THE SYSTEM SHALL render at most ten `NEWS` cards in a hover-pausable marquee.
2. WHEN AI renders a `news-cards` JSON block THE SYSTEM SHALL render no more than five `NEWS` cards and no more than five `RELEASE_ADVISORY` cards.
3. WHEN a card has no usable image THE SYSTEM SHALL render the editorial Obsidian/Crimson fallback without a broken-image layout.
4. WHEN a card has a safe external URL THE SYSTEM SHALL open it in a new tab with opener protection; unsafe URLs SHALL be omitted.
5. WHEN an advisory is package-specific THE SYSTEM SHALL preserve severity, avoid versions, recommended target, action, source, and code-impact context separately from live news metadata.

### Requirement 15: Ecosystem-Disambiguated News and Safe Images
**User Story:** As a polyglot maintainer, I want security news searches disambiguated by ecosystem and images upgraded safely, so that results are relevant and readable.

#### Acceptance Criteria
1. WHEN news search is generated THE SYSTEM SHALL include the detected npm, PyPI, crates.io, or Go ecosystem hint and use known package aliases for ambiguous package names.
2. WHEN an article exposes `og:image` or `twitter:image` THE SYSTEM SHALL prefer the usable high-resolution image after a bounded fetch.
3. WHEN only a provider thumbnail exists THE SYSTEM SHALL preserve it, upgrade supported Google CDN URLs to `=s600`, and render it with ambient framing rather than stretching it.
4. WHEN neither cover nor thumbnail is usable THE SYSTEM SHALL render a local editorial badge and SHALL NOT request an unbounded image source.
5. WHEN the AI agent audits or edits repository code THE SYSTEM SHALL run the live vulnerability check first and SHALL require explicit confirmation before `apply_security_fix_pr` or `push_to_github_pr`.

### Requirement 16: Universal Pre-Push Verification
**User Story:** As a maintainer, I want every generated code change verified before it reaches GitHub, so that compiler failures cannot become pull requests.

#### Acceptance Criteria
1. WHEN any Security Watch, AI, Inngest, or webhook path prepares files for a GitHub branch or commit THE SYSTEM SHALL call `verifyAndSelfHealWithE2B` before the write.
2. WHEN the first ecosystem verification fails THE SYSTEM SHALL reuse the same bounded sandbox session for at most two additional attempts and allow no more than five Gemini repair steps per retry.
3. WHEN verification still fails THE SYSTEM SHALL abort GitHub writes, mark the modernization job FAILED where applicable, and return `exitCode`, `stderr`, `stdout`, and `failedFiles` diagnostics.
4. WHEN verification succeeds THE SYSTEM SHALL destroy the E2B session immediately and pass only the verified or repaired candidate files to the write engine.
5. WHEN E2B is unavailable THE SYSTEM SHALL run and label the in-memory TypeScript AST fallback without representing it as a full compiler, test, or runtime verification.

### Requirement 17: Automatic GitHub Security Webhooks
**User Story:** As a repository owner, I want GitHub security webhooks connected automatically, so that vulnerability changes trigger timely audits without manual repository configuration.

#### Acceptance Criteria
1. WHEN an authenticated repository is connected THE SYSTEM SHALL register or reuse a webhook for `push`, `dependabot_alert`, and `repository_vulnerability_alert` through the GitHub REST API.
2. WHEN GitHub sends a webhook THE SYSTEM SHALL verify the configured HMAC SHA-256 signature in constant time and return HTTP 202 before running the background audit.
3. WHEN a background audit finds actionable high or critical vulnerabilities THE SYSTEM SHALL route any remediation candidate through the same E2B verification and shared PR engine.
4. WHEN webhook registration, authentication, ownership, or remediation fails THE SYSTEM SHALL stop safely and return or persist redacted diagnostics.
5. WHEN production requires a webhook secret but it is absent THE SYSTEM SHALL fail closed rather than accept unsigned webhook requests.

### Requirement 18: Developer-Native Iconography
**User Story:** As a developer using the operations cockpit, I want iconography that communicates engineering workflows, so that the interface does not look like a generic consumer-AI product.

#### Acceptance Criteria
1. WHEN Agent Studio or chat sessions are shown THE SYSTEM SHALL use the developer-native `Bot` icon rather than `Sparkles`.
2. WHEN autonomous modernization or swarm execution is shown THE SYSTEM SHALL use `Workflow`.
3. WHEN Migration Studio, Codebase Map, or Nightly Automations are shown THE SYSTEM SHALL use `Cpu`, `FolderGit2`, and `Clock` respectively.
4. WHEN these icons are replaced THE SYSTEM SHALL preserve routes, labels, accessibility, active states, and existing Hyper Crimson styling.
