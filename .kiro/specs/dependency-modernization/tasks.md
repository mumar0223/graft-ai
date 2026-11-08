# Dependency Modernization Tasks

## Foundation

- [x] Define dependency finding shape, stable identity, and severity values.
- [x] Define manifest and lockfile reconciliation inputs.
- [x] Define AST visitor boundaries for import, API, and configuration rules.
- [x] Document baseline targets for React 19, Next.js 16, and Prisma 7.

## Implementation Roadmap

- [ ] Implement manifest and lockfile version normalization.
- [ ] Implement deprecated-library rule definitions.
- [ ] Implement major-version and breaking-change detection.
- [ ] Implement `next/router` to `next/navigation` legacy-import detection.
- [ ] Implement `getInitialProps` Server Component migration detection.
- [ ] Implement Prisma 7 compatibility visitors.
- [ ] Assign Critical, High, and Medium severities with rule metadata.
- [ ] Persist and reconcile deterministic findings.
- [ ] Add regression fixtures for supported and unsupported syntax.
- [ ] Add lockfile conflict reporting and scan summaries.
