# Dependency Modernization Tasks

## Current Foundation

- [x] Define the user-owned `DeprecationFinding` schema and required `originalCode` and `proposedCode` fields.
- [x] Define AST scanner boundaries for Pages Router, React 19, Next.js 16, and Prisma 7 rules.
- [x] Define severity, stable rule identity, source evidence, and finding reconciliation fields.
- [x] Register the modernization scan step in the Inngest workflow.

## Implementation Roadmap

- [ ] Implement the custom Babel visitor for Pages Router and React 19 patterns.
- [ ] Implement TypeScript Compiler API visitors for Next.js 16 navigation and Server Component rules.
- [ ] Implement Prisma 7 schema and client-syntax visitors.
- [ ] Implement manifest and lockfile version normalization.
- [ ] Implement deterministic evidence hashing and finding upserts.
- [ ] Add Critical, High, and Medium severity assignments.
- [ ] Add unchanged, unsupported, and ambiguous syntax fixtures.
- [ ] Add React 19 hooks and Prisma 7 regression coverage.
- [ ] Add lockfile conflict reporting and scan summaries.
