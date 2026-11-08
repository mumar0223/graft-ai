# Dependency Modernization Design

## Architecture

A scan worker reads package manifests and lockfiles from the repository snapshot produced by Repository Intelligence. A dependency resolver normalizes package names, requested ranges, and resolved versions. Rule definitions map package/version conditions to severity and migration guidance.

Source rules parse TypeScript, TSX, JavaScript, and JSX with an AST parser. Visitors detect legacy imports, calls, declarations, and configuration shapes. Examples include `next/router` imports, `getInitialProps` members, and Prisma client patterns that require Prisma 7 changes. Visitors emit findings containing a rule ID, file path, source span, evidence hash, severity, and recommended action. They do not edit files.

Prisma stores findings against a repository and scan revision. A finding identity should include repository, scan target, rule ID, file or package key, and evidence hash so reruns reconcile rather than duplicate results. Inngest fans out independent dependency and source-analysis steps, then a final aggregation step updates the scan summary.

## AST Visitor Pattern

1. Parse a file using the configured TypeScript/Babel parser.
2. Visit only node types relevant to the rule.
3. Match semantic structure, not source text formatting.
4. Capture a bounded source span and normalized evidence hash.
5. Emit a finding with severity and migration reference.
6. Leave transformation to the Code Migration module.

## Data Flow

```mermaid
sequenceDiagram
    participant Inngest
    participant Scan as Modernization Scan
    participant Files as Indexed Files
    participant Resolver as Dependency Resolver
    participant Visitor as AST Visitors
    participant Prisma
    participant Dashboard

    Inngest->>Scan: Dispatch dependency scan
    Scan->>Files: Load manifest, lockfile, and source metadata
    Scan->>Resolver: Normalize dependency graph
    Resolver-->>Scan: Versions, conflicts, and package findings
    Scan->>Visitor: Parse eligible source files
    Visitor-->>Scan: AST findings with spans and evidence hashes
    Scan->>Prisma: Upsert deterministic findings
    Prisma-->>Dashboard: Severity summary and finding details
```

## Severity and Safety

Critical findings block automated migration when they indicate security, data-loss, or unrecoverable compatibility risk. High findings represent likely breaking changes. Medium findings represent deprecated or risky usage with a known migration path. Unknown parser or resolver states remain reviewable findings and never become automatic edits without a rule-specific transformation.
