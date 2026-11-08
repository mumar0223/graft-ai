# Dependency Modernization Requirements

## Feature Introduction

Dependency Modernization detects obsolete dependencies and source patterns across Pages Router code, React 19 hook usage, Next.js 16 migrations, and Prisma 7 syntax. It records reviewable findings for each user-owned repository and separates detection from approved AST transformation.

## User Stories

- As a maintainer, I want Pages Router APIs detected so legacy Next.js code has a clear migration path.
- As a React developer, I want hook usage checked against React 19 rules so breaking behavior is identified before upgrade.
- As a database developer, I want Prisma 7 syntax and configuration changes detected with precise source evidence.
- As a reviewer, I want each finding to contain the original code, proposed code, severity, and migration rule.
- As an operator, I want repeated scans to reconcile stable findings instead of creating duplicates.

## Acceptance Criteria

- WHEN a user-owned repository scan includes a Pages Router file THE SYSTEM SHALL detect configured legacy Pages Router APIs and persist file and location evidence.
- WHEN a source file uses a React hook pattern incompatible with the configured React 19 baseline THE SYSTEM SHALL create a finding with the matching rule and migration guidance.
- WHEN a Prisma schema or client usage is incompatible with Prisma 7 THE SYSTEM SHALL create a finding with the relevant source location and compatibility explanation.
- WHEN a finding is created THE SYSTEM SHALL persist `originalCode` and `proposedCode` on `DeprecationFinding` without modifying source files.
- WHEN a rule matches source syntax THE SYSTEM SHALL assign a configured severity and stable rule identity to the user-owned finding.
- WHEN a manifest or lockfile contains a deprecated or incompatible dependency THE SYSTEM SHALL report the package, current resolution, target baseline, and reconciliation status.
- WHEN the same source revision is scanned repeatedly THE SYSTEM SHALL reconcile equivalent findings using deterministic evidence instead of duplicating active findings.
- WHEN syntax is unsupported or ambiguous THE SYSTEM SHALL create a review-required result and SHALL NOT propose an automatic transformation.
- WHEN a finding is requested by a user THE SYSTEM SHALL return it only if its `userId` matches the verified session user.
