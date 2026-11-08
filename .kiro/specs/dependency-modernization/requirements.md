# Dependency Modernization Requirements

## Feature Summary

Dependency Modernization detects deprecated libraries, major-version changes, and source-level breaking changes. It combines manifest and lockfile analysis with AST visitors that identify migration patterns for React 19, Next.js 16, Prisma 7, and related ecosystem changes.

## User Stories

- As a repository owner, I want deprecated dependencies detected before they become a production risk.
- As a maintainer, I want major-version bumps classified by severity so I can prioritize work.
- As a migration author, I want legacy imports and APIs identified at the source location that requires a change.
- As an operator, I want package manifests and lockfiles reconciled so recommendations reflect the resolved dependency graph.
- As a reviewer, I want each finding to include a rule, severity, evidence, and safe migration guidance.

## Acceptance Criteria

- WHEN a repository scan includes a supported package manifest THE SYSTEM SHALL identify deprecated packages and versions using version-aware rules.
- WHEN a dependency major version differs from the configured target baseline THE SYSTEM SHALL create a finding with package name, current version, target version, and severity.
- WHEN source code imports `next/router` THE SYSTEM SHALL identify the legacy import and recommend the supported `next/navigation` migration path.
- WHEN source code uses `getInitialProps` in a targeted Next.js migration THE SYSTEM SHALL report a breaking-change finding with file and location evidence.
- WHEN source code or configuration uses a Prisma API incompatible with Prisma 7 THE SYSTEM SHALL report the matching rule and migration guidance.
- WHEN a finding is generated THE SYSTEM SHALL assign exactly one of Critical, High, Medium, or an explicitly configured lower severity and persist deterministic evidence.
- WHEN a lockfile conflicts with the manifest THE SYSTEM SHALL flag the reconciliation issue and SHALL NOT silently invent a resolved version.
- WHEN the same source revision is scanned repeatedly THE SYSTEM SHALL produce stable finding identifiers and avoid duplicate active findings.
- WHEN a rule cannot safely classify syntax or dependency state THE SYSTEM SHALL report an actionable unknown result rather than applying a speculative transformation.
