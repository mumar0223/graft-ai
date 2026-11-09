# Implementation Plan

- [x] 1. Implement the user-owned finding model.
  - [x] 1.1 Relate `DeprecationFinding` to `User`, `Repository`, and optional `ScanJob`.
  - [x] 1.2 Persist `originalCode`, `proposedCode`, source location, replacement, and status fields.
- [x] 2. Define the modernization scanner boundary.
  - [x] 2.1 Cover Pages Router, React 19, Next.js 16, and Prisma 7 rule families.
  - [x] 2.2 Define severity, source evidence, and finding reconciliation fields.
- [x] 3. Register the Inngest deprecation-scan workflow.
  - [x] 3.1 Register `scanAstDeprecations` with bounded concurrency.
  - [x] 3.2 Persist user-related findings and update repository scan counters.
  - [x] 3.3 Keep `originalCode` and `proposedCode` available for migration review.
- [x] 4. Implement the modernization-facing product UI baseline.
  - [x] 4.1 Ship the AST Deprecation Hunter capability card.
  - [x] 4.2 Ship the before/after modernization slider for reviewable transformations.
- [ ] 5. Implement the custom Babel visitor.
  - [ ] 5.1 Detect Pages Router and React 19 patterns through AST traversal.
  - [ ] 5.2 Preserve source evidence and source locations.
- [ ] 6. Implement TypeScript Compiler API visitors.
  - [ ] 6.1 Detect Next.js 16 navigation and Server Component patterns.
  - [ ] 6.2 Detect Prisma 7 schema and client syntax.
- [ ] 7. Implement dependency resolution and regression coverage.
  - [ ] 7.1 Normalize manifest and lockfile versions.
  - [ ] 7.2 Report conflicts without speculative resolution.
  - [ ] 7.3 Test unchanged, unsupported, ambiguous, and valid syntax.
  - [ ] 7.4 Test deterministic evidence hashes and finding reconciliation.

- [x] 8. Record runtime and session-aware review enhancements.
  - [x] 8.1 Hydrate the landing navbar and modernization CTAs through `useSession()`.
  - [x] 8.2 Revalidate client authentication on mount and window focus.
  - [x] 8.3 Document the Neon SSL pool lifecycle and idle-error guard.
  - [x] 8.4 Document P1000 auth API handling without exposing credentials.

- [x] 9. Implement the deprecation analytics cockpit.
  - [x] 9.1 Add the four modernization telemetry cards.
  - [x] 9.2 Add the seven-day flagged-versus-resolved chart and stack distribution breakdown.
  - [x] 9.3 Add the discovered deprecations audit table with modern targets, severity, and PR status.
  - [x] 9.4 Remove AI assistant and infrastructure-status badge surfaces from the dashboard.
