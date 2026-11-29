# Design Document

## Overview

Dependency Modernization analyzes user-owned repository findings for Pages Router, React 19, Next.js 16, and Prisma 7 migration work. The current codebase implements the user-relational `DeprecationFinding` model, original/proposed code fields, Stage 2 finding persistence in the five-stage pipeline, repository counters, and a focused landing page with four alternating capability cards plus a high-conversion CTA/footer surface. Multi-ecosystem dependency auditing against live registries, OSV vulnerability analysis in Security Watch, and verified remediation pull requests are implemented. Findings come from Stage 1 manifest drift (manifest upgrade findings) and from Stage 2's TypeScript compiler API scan of up to 150 JS/TS files, which flags three rules: `react/dom-render` (React 18+), `next/router-in-app-dir`, and `node/new-buffer`. Rule hits are flag-only (`proposedCode` null).

## Architecture

Dependency work starts in Stage 1 of the pipeline or in a Security Watch scan. The scanner discovers supported manifests, audits declared versions against the matching live registry in batches of 15, and checks each package against OSV. Results persist as user-owned findings and one `VulnerabilityReport` per repository. Security Watch and the AI vulnerability gate read those records. A remediation runs the live pre-check, then the E2B pre-push gate, then the shared PR engine.

```mermaid
flowchart LR
    M["Manifests: package.json, requirements.txt, pyproject.toml, Cargo.toml, go.mod"] --> A["Registry drift audit (npm, PyPI, crates.io, Go Proxy)"]
    A --> O["OSV.dev advisory check"] --> VR[("VulnerabilityReport")]
    A --> F[("DeprecationFinding")]
    VR --> SW["Security Watch pages"]
    VR --> AI["AI pre-code vulnerability gate"]
    SW -->|"Apply fixes"| PC["Live pre-check"]
    AI -->|"Approval card click"| PC
    WH["Signed GitHub webhook"] -->|"after()"| A
    PC --> E2B["E2B pre-push gate"] --> ENG["Shared PR engine"] --> GH["GitHub PR"]
```

- Registry, OSV, and news responses are untrusted; they are bounded, normalized, and sanitized before storage.
- The Security Watch overview loads only counts and up to 10 unique news cards; package lists load only on the detail page.
- Webhook remediation writes to GitHub only when the owner's `autoOpenPRs` setting is exactly `true`.

## Components and Interfaces

### Dependency Resolver

The planned resolver reads package manifests and lockfiles, normalizes requested and resolved versions, compares them with target baselines, and emits package findings or explicit reconciliation conflicts.

### AST Visitor Registry

The planned registry maps a stable rule ID to a parser mode, visitor, severity policy, and migration reference. Visitors use Babel or the TypeScript Compiler API and match semantic nodes instead of formatted source text. Today `lib/ast/source-scanner.ts` holds the three detection rules with stable IDs and version gates; severity policy and migration references are not built.

### Scan Workflow

Findings are produced by Stage 2 (Deep AST Archaeologist) of the `modernizeRepository` pipeline, which runs with per-repository concurrency. It turns Stage 1's outdated packages and the TypeScript-AST rule hits into one open finding per repository, `filePath`, and `symbolName` (status `PENDING` or `PATCHED`), refreshes an existing open finding instead of duplicating it, writes `outdatedDepsCount` and `deprecatedApisCount` every run, writes the deterministic `computeHealthScore()` result and `lastScanAt` when the tree was read, and saves the architecture graph when Codebase Doctor rebuilt it. The earlier standalone `scanAstDeprecations` function saved hardcoded sample findings, was never triggered, and has been removed.

### Finding Writer

The finding writer receives a user-scoped scan context and a visitor result, then upserts a deterministic `DeprecationFinding`. It does not edit files. It records `filePath`, `lineNumber`, `symbolName`, `deprecatedInVersion`, `replacementSymbol`, `originalCode` (source evidence), `proposedCode` (null for flag-only rule hits), and `scanJobId`. Planned: `ruleId` and severity columns; today the rule ID exists only on the scanner hit and in the Stage 2 log.

### Product Review Surfaces

The public landing page exposes the flagship Agent Studio hero, four alternating capability cards anchored to Architecture, Security, Codemods, and Pipeline, and an upgraded CTA/footer surface with trust verification badges. These surfaces explain the modernization flow without replacing server-side scan and migration authorization.

### Interfaces

```text
ModernizationScanContext {
  userId: string
  repositoryId: string
  scanJobId: string
  revision: string               // planned; scans read the default-branch head today
}

// Planned finding shape. Today the scanner hit (lib/ast/source-scanner.ts) carries
// ruleId, path, line, symbol, snippet, deprecatedIn, and replacement; severity and
// evidenceHash do not exist yet.
RuleFinding {
  ruleId: string
  severity: Critical | High | Medium
  filePath: string
  lineNumber: number
  symbolName: string
  originalCode: string
  proposedCode: string
  evidenceHash: string
}

RuleVisitor {
  parse(input: string): SyntaxTree
  visit(tree: SyntaxTree, context: ModernizationScanContext): RuleFinding[]
}
```

## Data Models

`DeprecationFinding` is user-first and repository-scoped:

```text
User 1--* DeprecationFinding
Repository 1--* DeprecationFinding
ScanJob 1--* DeprecationFinding (optional scan association)

DeprecationFinding {
  userId
  repositoryId
  scanJobId?
  filePath
  lineNumber
  symbolName
  deprecatedInVersion?
  replacementSymbol?
  originalCode?
  proposedCode?
  status
}
```

Today finding identity is user, repository, `filePath`, and `symbolName` among open (`PENDING`/`PATCHED`) findings, which lets rescans refresh the same logical result while preserving tenant isolation. Planned: add source revision, rule ID, and a normalized evidence hash to the identity.

## Correctness Properties

### Property 1: Syntax-Tree Matching

Visitors match syntax-tree structure rather than formatting or regular-expression replacement.

**Validates: Requirements 4.1**

### Property 2: User-Owned Findings

Every persisted finding belongs to the verified scan user and repository.

**Validates: Requirements 1.3**

### Property 3: Reproducible Evidence

Every finding contains enough source location and rule evidence to reproduce the detection.

**Validates: Requirements 4.2**

### Property 4: Stable Finding Identity

Repeating a scan over the same revision produces stable finding identities.

**Validates: Requirements 4.1**

### Property 5: Detection Never Mutates Source

Detection never changes source files; only an approved migration may transform them. Today that is the structural `package.json` edit or a user-approved snippet applied by `applyExactSnippetEdit()`; AST recipes are planned in `.kiro/specs/source-codemods`.

**Validates: Requirements 4.3**

### Property 6: No Automatic Patch for Ambiguous Syntax

Unsupported or ambiguous syntax cannot produce an automatic patch.

**Validates: Requirements 4.3**

### Property 7: Distinct Original and Proposed Code

The landing-page modernization preview keeps original and proposed code visually distinct.

**Validates: Requirements 5.3**

## Error Handling

Parser errors are isolated to the affected file and recorded as bounded review-required diagnostics. Lockfile and manifest conflicts are explicit findings and never silently resolved. Missing authorization stops the scan before source access. Database write failures are retryable and idempotent. Diagnostics must omit credentials, full environment values, and unbounded source content.

## Testing Strategy

Use fixtures for Pages Router imports and APIs, React 19 hooks, Next.js navigation patterns, Prisma 7 schemas and clients, manifest ranges, lockfile conflicts, unsupported syntax, and ambiguous syntax. Test visitor location and evidence stability, finding upsert idempotence, user isolation, severity mapping, and the invariant that detection does not edit files. Test the landing capability cards and the Codemods diff showcase for expected labels and before/after states. Planned: run target-repository parsing inside the sandbox; today Stage 2 parses in the app process (parse only, no execution).

## Sequence

```mermaid
sequenceDiagram
    participant Inngest
    participant S1 as Stage 1 Dependency Sentinel
    participant S2 as Stage 2 AST Archaeologist
    participant GitHub
    participant Scanner as lib/ast source scanner
    participant Prisma
    participant Dashboard

    Inngest->>S1: repo/modernize.requested (one run per repository)
    S1->>GitHub: Read manifest
    S1->>S1: Registry drift audit + OSV audit
    S1-->>S2: outdatedCount, majorDriftCount, deprecatedCount, outdated items
    S2->>GitHub: Read whitelisted tree and up to 150 JS/TS files
    S2->>Scanner: Parse with the TypeScript compiler API
    Scanner-->>S2: Imports (blast radius) and rule hits
    S2->>Prisma: Upsert open findings (manifest upgrades with proposedCode, rule hits flag-only)
    S2->>Prisma: Write counters; health + lastScanAt only if tree was read
    Prisma-->>Dashboard: Counts, health, and findings summary
```

## Runtime and Auth Enhancements

Modernization review surfaces now consume a reactive client session state rather than a static client assumption. `useSession()` fetches the sanitized session endpoint on mount, revalidates on focus, and exposes `mutate()` for explicit refreshes. The landing navbar, hero action, and footer CTA use that state to switch between protected dashboard actions and guest signup/sign-in actions.

The Prisma adapter runtime uses a bounded `pg.Pool` with Neon SSL detection, ten maximum connections, a 30-second idle timeout, a five-second connection timeout, and an idle-client error listener. Prisma `P1000` failures at login and signup are handled at the API boundary with a user-facing response contract.

## Dashboard Operations Architecture

Modernization findings are presented through a telemetry cockpit rather than an AI assistant. The dashboard displays active deprecation totals, the seven-day flagged-versus-resolved chart, stack distribution, and a line-level audit table with repository and file, deprecated symbol and version, replacement, and status (a severity column is planned; findings have no severity field yet). The two-panel shell removes the right rail and reserves the full remaining viewport for analytics after the 250px navigation sidebar.

The dashboard navbar exposes command search, notifications, the connected repository count, and `+ Connect Repo`; AST sweeps are triggered from cockpit repository rows. It intentionally excludes model badges, agent suggestion pills, `NEON CONNECTED`, and `INNGEST RUNNING` badges.

## Multi-Ecosystem Dependency Sentinel

`lib/tools/dependency-scanner.ts` is the dependency audit boundary. It probes supported root manifests in priority order, parses ecosystem-specific declarations, selects the corresponding live registry, chunks dependency entries in groups of 15, and audits each chunk through `Promise.all`. The scanner returns typed dependency items with current constraint, cleaned version, latest version, drift type, ecosystem, deprecation state, and reason.

Registry adapters are:

- npm: `https://registry.npmjs.org/<pkg>/latest`, reading `version` and `deprecated`.
- PyPI: `https://pypi.org/pypi/<pkg>/json`, reading `info.version` and yanked state.
- crates.io: `https://crates.io/api/v1/crates/<pkg>`, reading the crate max version.
- Go Proxy: `https://proxy.golang.org/<mod>/@latest`, reading the latest module version.

The scanner measures elapsed time with `Date.now()`, formats seconds, and produces logs/tool calls for the Automation Pipeline UI.

## Dependency Audit Sequence

```mermaid
sequenceDiagram
    participant Pipeline as ModernizeRepository
    participant Sentinel as Dependency Sentinel
    participant GitHub
    participant Registry as Live Ecosystem Registry
    participant Prisma

    Pipeline->>Sentinel: Start Stage 1
    Sentinel->>GitHub: Discover supported manifests
    GitHub-->>Sentinel: Manifest content
    Sentinel->>Sentinel: Parse dependencies and chunk by 15
    par Concurrent registry batch
        Sentinel->>Registry: Query npm/PyPI/crates.io/Go Proxy
    end
    Registry-->>Sentinel: Latest versions and deprecation notices
    Sentinel->>Sentinel: Classify semver drift and measure duration
    Sentinel->>Prisma: Persist stage logs, tool calls, and duration
```

## Security Watch and OSV Advisory Engine

`VulnerabilityReport` is a one-to-one user/repository security snapshot. `analyzeRepositorySecuritySnapshot` combines the existing multi-ecosystem dependency scanner with OSV batch queries, OSV detail lookups, live registry versions, semver comparison, severity normalization, source search/read checks, Vertex compatibility analysis, and optional advisory news. It chooses the lowest safe patched same-major upgrade when possible, otherwise a safe downgrade, and records code-impact verdicts and affected source locations.

The Security Watch hub aggregates audited/running repositories, vulnerable package counts, critical/high counts, upgrade/downgrade counts, code-change/leave-as-is decisions, risk score, and at-risk rows. Repository detail exposes package recommendations, source impact, advisory cards, and an explicit Apply Safe Fixes & Open PR action. Reports recover stale RUNNING state and represent missing reports as UNSCANNED.

### Security API and Webhook Sequence

```mermaid
sequenceDiagram
    actor User
    participant Hub as Security Watch
    participant Scan as /api/vulnerabilities/scan
    participant After as Next after()
    participant Advisor as Vulnerability Advisor
    participant OSV as OSV.dev
    participant Registry as Live Registry
    participant Prisma
    participant GitHub

    User->>Hub: Start repository or all-repository scan
    Hub->>Scan: Authenticated scan request
    Scan->>Prisma: Upsert RUNNING VulnerabilityReport
    Scan->>After: Schedule executeAndPersistSecurityAudit
    After->>Advisor: Audit manifest and dependencies
    Advisor->>OSV: Query vulnerability batch/details
    Advisor->>Registry: Resolve stable versions
    Advisor->>Prisma: Persist package actions, risk, news, scannedAt
    User->>Hub: Apply safe security fix
    Hub->>GitHub: Shared authenticated PR engine
    GitHub-->>Prisma: PR metadata and finding statuses
```

## FloatingToast and Zero-Layout-Shift Feedback

`components/ui/floating-toast.tsx` is a client-side overlay boundary for scan, reconnect, fork, PR, pipeline, schedule, and sign-in outcomes. Migration Studio push errors, the pipeline card and full pipeline page completion toasts, schedule saves, and login/signup errors use it instead of inline banners. It returns no flow element when empty and otherwise uses fixed bottom-right positioning, a bounded width, severity-specific Obsidian palettes, a dismiss button, and an action link. Internal actions use Next `Link`; external actions are restricted to HTTP(S) and use opener protection. Timeout defaults are longer for actionable errors and successes so the user can follow the remediation path.

## Auto-Fork and Cross-Repository PR Engine

`resolvePushWriteTarget()` first resolves the user-owned repository and authenticated token, checks the repository's `permissions.push` (and the `x-oauth-scopes` header only when it lists scopes, as classic OAuth tokens do; GitHub App user tokens send it empty), and chooses one of two write paths:

1. A user with push, maintain, or admin permission writes to the upstream repository.
2. A read-only or external repository creates or reuses a user fork, waits for the fork's default branch ref, writes the commit to the fork, and sets the Pull Request head to the fork owner while preserving the upstream base.

All failure branches return status-specific, redacted messages. Token expiry, missing write scope, organization OAuth restrictions, and resource-access failures can set `reconnectRequired`. The engine never searches outside repositories owned by the verified user and never falls back to an unrelated repository.

Before security remediation writes, `applySecurityFixesWithPreCheck()` checks open security PRs and re-verifies live GitHub state. It returns an already-fixed/duplicate result without creating a branch when a matching PR exists or the target is already patched. The AI-facing `apply_security_fix_pr` tool never writes directly: it shows a PR approval card, and the pre-check runs after the user's verified Approve click. The direct `/api/vulnerabilities/[repoId]/apply` route also calls `applySecurityFixesWithPreCheck()` with the verified session `userId`; the Security Watch Apply Fixes click is its confirmation. Package.json edits use `updatePackageJsonVersions()` (a DOWNGRADE pins the exact version) and source updates use the strict exact-once `applyExactSnippetEdit()`. Known gap: `requirements.txt`, `go.mod`, and TOML manifests are still rewritten by line-level regex in `lib/security/vulnerability-advisor.ts`.

## OSV, News, and Ecosystem Query Pipeline

`analyzeRepositorySecuritySnapshot()` combines the dependency audit, OSV batch/detail results, live registry resolution, source-impact analysis, and optional web news. It persists release advisories as `RELEASE_ADVISORY` cards and collects live articles as `NEWS` cards. News queries add an ecosystem hint from `ecoHintMap` and use `newsAliases` for packages whose names have common framework, registry, or language collisions. The persisted summary can retain up to ten news articles and sixteen release advisories; shared AI tool output caps the two rendered groups at five each.

The UI keeps the data streams distinct: `SecurityNewsMarquee` displays up to ten news articles and pauses on hover, while `InlineMarkdownNewsCards` displays bounded AI card groups. Every link and image URL is validated before rendering.

## Three-Tier Image Resolution

`universalSearch` enriches news results through this priority order:

- First, preserve an existing usable full-resolution image or fetch bounded HTML metadata and select `og:image`/`twitter:image`.
- Second, preserve a provider thumbnail and normalize supported Google CDN sizing to `=s600`. The UI places thumbnails inside an ambient blurred frame and uses `object-contain` for the crisp foreground image.
- Third, render a local editorial card with the Obsidian background and Hyper Crimson security-news badge.

Metadata resolution accepts only HTTP(S), rejects obvious loopback hosts, uses a 2.4-second timeout, reads at most 48KB, and suppresses fetch/parse failures. The UI treats image load failure as a transition to the next tier rather than a broken card.

## AI Pre-Code Vulnerability Gate

Both AI stream routes inject `getPromptSecurityContextSnapshot()` and instruct the model to call `check_package_vulnerabilities` before repository code inspection or modification. The response contract includes vulnerable packages, avoid versions, safe target versions, actions, code-impact verdicts, affected files, and separate NEWS/advisory card groups. `apply_security_fix_pr` is confirmation-gated and invokes the duplicate/live-state pre-check; `push_to_github_pr` remains explicit-only for ordinary modernization changes.

## Sidebar AI Overlay Contract

The Sidebar Archaeologist composer is positioned as an absolute `bottom-3 left-3 right-3 z-20` overlay over the map/file surface. The canvas and its local scrolling dimensions remain stable while the input is open or streaming. The Sidebar receives only the eleven shared archaeology/security/sandbox tools, including `apply_security_fix_pr`, which only creates an approval card. It never receives the nine Agent Studio-only tools, including `push_to_github_pr`.

## Universal E2B Pre-Push Verifier

`lib/sandbox/e2b-verifier.ts` provides two related boundaries. `runIsolatedSandboxCheck()` executes candidate files in an E2B micro-VM when configured and falls back to in-memory TypeScript AST diagnostics without E2B. `verifyAndSelfHealWithE2B()` keeps one VM for up to three attempts, detects the candidate ecosystem, runs a bounded syntax/compiler command, and asks Gemini for up to five repair steps between failed attempts. It returns verified or repaired files plus exit code, stderr, stdout, failed files, logs, attempts, and duration. The caller must refuse to create a branch or commit when `ok` is false.

`pushGitHubMigrationPr()` invokes the verifier after building concrete file changes and before resolving the GitHub write target. Security Watch, AI security-fix, and Agent Studio paths therefore receive the same pre-push safety gate. Stage 4 invokes it directly and Stage 5 aborts when its result is not passed. The E2B object is killed in `finally` on every configured-E2B path. Candidate paths are normalized and traversal is rejected, verification runs fixed commands with paths passed through a manifest file, the clone token travels only through an environment-scoped credential helper, and diagnostics are redacted and capped. Full resource isolation beyond the E2B VM remains a hardening goal, and the AST fallback is syntax-only.

## Stage 3/4/5 Safety Sequence

```mermaid
sequenceDiagram
    participant Stage3 as AI Codemod Synthesizer
    participant Stage4 as Isolated Sandbox Verification
    participant Gate as verifyAndSelfHealWithE2B / runStaticAstCheck
    participant Stage5 as Autonomous PR Generation
    participant Engine as pushGitHubMigrationPr
    participant GitHub
    participant Notify as User Notification

    Stage3->>Stage3: updatePackageJsonVersions() + Gemini upgrade notes
    Stage3->>Stage4: Exact changed files (step3Result.files)
    Stage4->>Stage4: checkManifestInvariants()
    alt Invariant fails
        Stage4-->>Stage5: passed=false
    else isolatedContainer on
        Stage4->>Gate: E2B check, up to 3 attempts (1 unless strictInvariants on)
    else isolatedContainer off
        Stage4->>Gate: Static AST check, 1 attempt
    end
    alt Verification passes
        Gate-->>Stage4: verifiedFiles
        Stage4-->>Stage5: passed=true, verifiedFiles
        alt autoOpenPRs !== true
            Stage5->>Stage5: Run ends STAGED, no GitHub write
        else autoOpenPRs === true
            Stage5->>Engine: verifiedFiles
            Engine->>Gate: Second pre-push gate run on the same files
            Engine->>GitHub: Branch, commit, PR (STAGED with reason on engine failure)
        end
    else Verification fails
        Gate-->>Stage4: stderr, failedFiles, exitCode
        Stage4-->>Stage5: passed=false
        Stage5-->>Notify: ScanJob FAILED, WARNING notification, redacted diagnostics
        Stage5-xGitHub: Abort, no write
    end
```

## Webhook Registration and Background Security Audit

`POST /api/repositories` creates the user-owned repository and invokes `autoRegisterRepositoryWebhook()` with the server-side OAuth token. The registrar lists existing hooks to avoid duplicate URLs and creates the Graft endpoint with push, Dependabot, and repository vulnerability alert events. `/api/webhooks/github` validates the signature, recognizes supported event types, marks the report RUNNING, and schedules OSV/registry auditing through `after()` before returning HTTP 202. Eligible remediation candidates enter the shared E2B and PR boundaries.

Webhook registration must be idempotent and timeout-bounded. The event route verifies the HMAC signature, returns 503 in production when the secret is absent, resolves the repository through the globally unique `Repository.fullName` (one owner per repository), redacts provider diagnostics, and opens automatic remediation PRs only when the owner's `settings.autoOpenPRs` is `true`. Registration is skipped when `getPublicAppUrl()` (`lib/http/app-url.ts`) returns null: `NEXT_PUBLIC_APP_URL` unset, not http(s), or in production a local or private host. In production the registrar also removes stale Graft hooks left on an older host (`isStaleGraftHook()` in `lib/github/webhook-match.ts`).

## Developer-Native Visual Language

The operations cockpit removes generic Sparkles iconography. Agent Studio uses Bot, autonomous modernization and swarm surfaces use Workflow, Migration Studio uses Cpu, Codebase Map uses FolderGit2, and Nightly Automations uses Clock. These changes are presentation-only and preserve navigation and authorization behavior.
