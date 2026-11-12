# Requirements Document

## Introduction

Dependency Modernization detects obsolete dependencies and source patterns across Pages Router code, React 19 hook usage, Next.js 16 migrations, and Prisma 7 syntax. The current product includes the user-relational `DeprecationFinding` model, reviewable original/proposed code fields, the registered Inngest scan workflow, repository counters, an AST-themed capability card, and a before/after modernization slider. Full source visitors and dependency resolution remain implementation requirements.

## Requirements

### Requirement 1
**User Story:** As a maintainer, I want Pages Router APIs detected, so that legacy Next.js code has a clear migration path.

#### Acceptance Criteria
1. WHEN a user-owned repository scan includes a Pages Router file THE SYSTEM SHALL detect configured legacy Pages Router APIs and persist file and location evidence.
2. WHEN a Pages Router finding is created THE SYSTEM SHALL assign the matching rule identity, severity, and migration guidance.
3. WHEN a user requests a Pages Router finding THE SYSTEM SHALL return it only if its `userId` matches the verified session user.

### Requirement 2
**User Story:** As a React developer, I want hook usage checked against React 19 rules, so that breaking behavior is identified before upgrade.

#### Acceptance Criteria
1. WHEN a source file uses a React hook pattern incompatible with the configured React 19 baseline THE SYSTEM SHALL create a finding with the matching rule and migration guidance.
2. WHEN a React hook pattern is unsupported or ambiguous THE SYSTEM SHALL create a review-required result and SHALL NOT propose an automatic transformation.
3. WHEN the same source revision is scanned repeatedly THE SYSTEM SHALL reconcile equivalent React findings instead of duplicating active findings.

### Requirement 3
**User Story:** As a database developer, I want Prisma 7 syntax changes detected, so that schema and client migrations have precise source evidence.

#### Acceptance Criteria
1. WHEN a Prisma schema or client usage is incompatible with Prisma 7 THE SYSTEM SHALL create a finding with the relevant source location and compatibility explanation.
2. WHEN a Prisma finding is created THE SYSTEM SHALL persist `originalCode` and `proposedCode` on `DeprecationFinding` without modifying source files.
3. WHEN a manifest or lockfile contains an incompatible Prisma dependency THE SYSTEM SHALL report the package, current resolution, target baseline, and reconciliation status.

### Requirement 4
**User Story:** As a reviewer, I want stable and complete findings, so that every proposed modernization can be evaluated safely.

#### Acceptance Criteria
1. WHEN a rule matches source syntax THE SYSTEM SHALL assign a configured severity and stable rule identity to the user-owned finding.
2. WHEN a finding is persisted THE SYSTEM SHALL include bounded source evidence, file location, and the applicable migration rule.
3. WHEN syntax is unsupported or ambiguous THE SYSTEM SHALL preserve the source unchanged and mark the finding for review.

### Requirement 5
**User Story:** As a product user, I want to understand the modernization pipeline before scanning, so that I can evaluate the proposed transformation.

#### Acceptance Criteria
1. WHEN the landing page renders THE SYSTEM SHALL show the AST Deprecation Hunter capability and the before/after modernization slider.
2. WHEN a scan workflow is registered THE SYSTEM SHALL expose the `scanAstDeprecations` Inngest function with bounded concurrency.
3. WHEN a finding is shown for migration review THE SYSTEM SHALL retain its `originalCode` and `proposedCode` values.

### Requirement 6
**User Story:** As a user reviewing modernization findings, I want the client UI to reflect session changes in real time, so that migration actions always use the current authentication state.

#### Acceptance Criteria
1. WHEN the landing navbar or a primary CTA mounts THE SYSTEM SHALL hydrate through `useSession()` and render the current authenticated or guest action.
2. WHEN the browser window regains focus THE SYSTEM SHALL refresh the session state before changing protected navigation actions.
3. WHEN the database pool encounters an idle client error THE SYSTEM SHALL route the error through the registered pool listener without an unhandled process rejection.
4. WHEN a Neon connection string is configured THE SYSTEM SHALL create the Prisma PostgreSQL pool with the configured Neon SSL option and bounded lifecycle settings.

### Requirement 7
**User Story:** As a modernization reviewer, I want deprecation analytics and audit rows in one cockpit, so that I can prioritize flagged syntax and replacement targets.

#### Acceptance Criteria
1. WHEN the dashboard renders modernization telemetry THE SYSTEM SHALL show the four metric cards for connected repositories, active deprecations, nightly sweeps, and verified pull requests.
2. WHEN the dashboard renders analytics THE SYSTEM SHALL show a seven-day flagged-versus-resolved bar chart and a stack distribution breakdown.
3. WHEN a discovered deprecation is displayed THE SYSTEM SHALL show its file and line, deprecated syntax, modern target, severity, and PR status.
4. WHEN the dashboard renders infrastructure status THE SYSTEM SHALL omit AI chat controls, model badges, and `NEON CONNECTED` or `INNGEST RUNNING` badges.

### Requirement 10
**User Story:** As a maintainer of a polyglot repository, I want dependencies audited across supported ecosystems, so that version drift and registry deprecations are visible before modernization work begins.

#### Acceptance Criteria
1. WHEN a repository contains `package.json`, `requirements.txt`, `pyproject.toml`, `Cargo.toml`, or `go.mod` THE SYSTEM SHALL detect the first supported manifest and parse its dependency declarations.
2. WHEN dependencies are discovered THE SYSTEM SHALL query the matching npm, PyPI, crates.io, or Go Proxy registry in batches of 15 with concurrent requests within each batch.
3. WHEN registry responses are received THE SYSTEM SHALL classify each dependency as major, minor, patch, or current drift and record official deprecation or yank notices.
4. WHEN an audit completes THE SYSTEM SHALL report dependency totals, outdated and major counts, deprecation counts, logs, tool calls, duration milliseconds, and formatted duration.
5. WHEN no supported manifest is present THE SYSTEM SHALL return a completed empty audit with an explicit no-manifest log rather than fabricate dependencies.

### Requirement 11
**User Story:** As a repository maintainer, I want OSV-backed vulnerability intelligence with safe version and source-impact recommendations, so that security updates do not blindly break application code.

#### Acceptance Criteria
1. WHEN an authenticated user scans repositories THE SYSTEM SHALL persist one user-owned VulnerabilityReport per repository with status, manifest/ecosystem, package counters, risk score, packages, advisory news, error, and scannedAt.
2. WHEN a supported dependency is audited THE SYSTEM SHALL query OSV.dev and the matching live registry, normalize severity, and classify safe UPGRADE, DOWNGRADE, KEEP, or NONE action.
3. WHEN a package action may affect source code THE SYSTEM SHALL inspect real source references and classify CODE_UPDATE_REQUIRED or LEAVE_CODE_AS_IS with grounded affected locations.
4. WHEN an authenticated user opens Security Watch or a repository detail page THE SYSTEM SHALL show vulnerability, severity, action, code-impact, and advisory-news data only for repositories owned by that user.
5. WHEN a user explicitly applies a safe security fix THE SYSTEM SHALL route the manifest/source changes through the shared GitHub PR engine and create a user-owned success notification.
6. WHEN a GitHub Dependabot, vulnerability-alert, push, or ping webhook is received THE SYSTEM SHALL verify the configured HMAC signature and schedule an after-based user-owned audit.
