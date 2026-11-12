# Design Document

## Overview

Dependency Modernization analyzes user-owned repository findings for Pages Router, React 19, Next.js 16, and Prisma 7 migration work. The current codebase implements the user-relational `DeprecationFinding` model, original/proposed code fields, registered `scanAstDeprecations` workflow, repository counters, and the landing-page capability and diff-preview surfaces. Full parser visitors and dependency resolution remain future implementation layers.

## Components and Interfaces

### Dependency Resolver

The planned resolver reads package manifests and lockfiles, normalizes requested and resolved versions, compares them with target baselines, and emits package findings or explicit reconciliation conflicts.

### AST Visitor Registry

The planned registry maps a stable rule ID to a parser mode, visitor, severity policy, and migration reference. Visitors use Babel or the TypeScript Compiler API and match semantic nodes instead of formatted source text.

### Registered Scan Workflow

The current `scanAstDeprecations` Inngest function receives a repository scan event with bounded concurrency, loads the repository context, persists reviewable findings, completes the scan job, and updates repository deprecation counters. Replacing the sample analysis with real visitors remains a roadmap task.

### Finding Writer

The finding writer receives a user-scoped scan context and a visitor result, then upserts a deterministic `DeprecationFinding`. It does not edit files. It records source evidence, `originalCode`, `proposedCode`, rule identity, severity, and scan provenance.

### Product Review Surfaces

The landing page exposes an AST Deprecation Hunter capability card and a before/after modernization slider. These surfaces explain the finding and transformation flow without replacing server-side scan and migration authorization.

### Interfaces

```text
ModernizationScanContext {
  userId: string
  repositoryId: string
  scanJobId: string
  revision: string
}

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

Finding identity combines user, repository, source revision, rule ID, file path, and normalized evidence hash. This allows rescans to reconcile the same logical result while preserving tenant isolation.

## Correctness Properties

- Visitors match syntax-tree structure rather than formatting or regular-expression replacement.
- Every persisted finding belongs to the verified scan user and repository.
- Every finding contains enough source location and rule evidence to reproduce the detection.
- Repeating a scan over the same revision produces stable finding identities.
- Detection never changes source files; only an approved migration recipe may transform them.
- Unsupported or ambiguous syntax cannot produce an automatic patch.
- The landing-page modernization preview keeps original and proposed code visually distinct.

## Error Handling

Parser errors are isolated to the affected file and recorded as bounded review-required diagnostics. Lockfile and manifest conflicts are explicit findings and never silently resolved. Missing authorization stops the scan before source access. Database write failures are retryable and idempotent. Diagnostics must omit credentials, full environment values, and unbounded source content.

## Testing Strategy

Use fixtures for Pages Router imports and APIs, React 19 hooks, Next.js navigation patterns, Prisma 7 schemas and clients, manifest ranges, lockfile conflicts, unsupported syntax, and ambiguous syntax. Test visitor location and evidence stability, finding upsert idempotence, user isolation, severity mapping, and the invariant that detection does not edit files. Test the landing capability cards and modernization slider for expected labels and before/after states. Run target-repository parsing inside the sandbox.

## Sequence

```mermaid
sequenceDiagram
    participant Landing as Landing Review Surfaces
    participant Inngest
    participant Scan as User-scoped ScanJob
    participant Resolver as Dependency Resolver
    participant Files as Indexed Files
    participant Visitors as AST Visitor Registry
    participant Prisma
    participant Dashboard

    Landing-->>Dashboard: Present capability and before/after context
    Inngest->>Scan: Dispatch modernization scan
    Scan->>Resolver: Normalize manifests and lockfiles
    Resolver-->>Scan: Dependency findings and conflicts
    Scan->>Files: Load Pages, React, Next, and Prisma sources
    Scan->>Visitors: Parse and visit AST nodes
    Visitors-->>Scan: Findings with originalCode and proposedCode
    Scan->>Prisma: Upsert user-owned DeprecationFinding rows
    Prisma-->>Dashboard: Severity and health summary
```

## Runtime and Auth Enhancements

Modernization review surfaces now consume a reactive client session state rather than a static client assumption. `useSession()` fetches the sanitized session endpoint on mount, revalidates on focus, and exposes `mutate()` for explicit refreshes. The landing navbar, hero action, and footer CTA use that state to switch between protected dashboard actions and guest signup/sign-in actions.

The Prisma adapter runtime uses a bounded `pg.Pool` with Neon SSL detection, ten maximum connections, a 30-second idle timeout, a five-second connection timeout, and an idle-client error listener. Prisma `P1000` failures at login and signup are handled at the API boundary with a user-facing response contract.

## Dashboard Operations Architecture

Modernization findings are presented through a telemetry cockpit rather than an AI assistant. The dashboard displays active deprecation totals, the seven-day flagged-versus-resolved chart, stack distribution, and a line-level audit table with deprecated syntax, modern targets, severity, and PR status. The two-panel shell removes the right rail and reserves the full remaining viewport for analytics after the 250px navigation sidebar.

The dashboard navbar exposes command search, connected repository count, and Run AST Sweep. It intentionally excludes model badges, agent suggestion pills, `NEON CONNECTED`, and `INNGEST RUNNING` badges.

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
