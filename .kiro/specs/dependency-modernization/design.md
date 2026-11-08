# Dependency Modernization Design

## Architecture

A user-authorized Inngest scan loads manifests, lockfiles, and indexed source files for a repository and scan job. A dependency resolver normalizes package names, requested ranges, resolved versions, and target baselines. Source analysis then dispatches AST visitors for Pages Router, React 19, Next.js 16, and Prisma 7 rules.

Visitors match semantic nodes rather than formatted text. Each visitor emits a deterministic finding containing `userId`, `repositoryId`, optional `scanJobId`, rule ID, severity, file path, line number, symbol name, bounded source evidence, `originalCode`, `proposedCode`, and an evidence hash. Visitors never rewrite files; Code Migration consumes approved findings.

The Prisma `DeprecationFinding` relation is user-first and repository-scoped:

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

Finding identity combines the user, repository, scan revision, rule ID, file path, and normalized evidence hash. This allows rescans to update the same logical result while preserving tenant isolation.

## Visitor Pattern

1. Parse TypeScript, TSX, JavaScript, JSX, or Prisma input with the configured parser.
2. Visit only semantic node types relevant to the rule.
3. Match imports, calls, declarations, hooks, schema blocks, and configuration structures.
4. Capture a bounded source span and normalized evidence hash.
5. Generate `originalCode` and a proposed migration representation without editing the file.
6. Persist the finding and route approved work to an AST codemod.

## Sequence

```mermaid
sequenceDiagram
    participant Inngest
    participant Scan as User-scoped ScanJob
    participant Resolver as Dependency Resolver
    participant Files as Indexed Files
    participant Visitors as AST Visitors
    participant Prisma
    participant Dashboard

    Inngest->>Scan: Dispatch modernization scan
    Scan->>Resolver: Normalize manifests and lockfiles
    Resolver-->>Scan: Dependency findings and conflicts
    Scan->>Files: Load Pages, React, Next, and Prisma sources
    Scan->>Visitors: Parse and visit AST nodes
    Visitors-->>Scan: Findings with originalCode and proposedCode
    Scan->>Prisma: Upsert user-owned DeprecationFinding rows
    Prisma-->>Dashboard: Severity and health summary
```

## Rule Coverage

Initial visitor families cover Pages Router APIs, React 19 hook compatibility, Next.js 16 navigation and Server Component migration, and Prisma 7 schema/client changes. Unknown parser states remain reviewable and cannot be converted into automatic patches.
