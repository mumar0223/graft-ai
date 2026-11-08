---
inclusion: always
---

# Architecture Rules

## Route Groups and Navigation

- Keep `app/page.tsx` as the public landing page at `/`. The landing page uses the Cursor-style three-section layout, floating pill navigation, and Hyper Crimson visual system.
- Keep authentication screens in `app/(auth)/`: `/login` and `/signup`. Authenticated users must be redirected to `/dashboard`; unauthenticated users must not reach protected workspace routes.
- Keep the protected product cockpit in `app/(app)/`: `/dashboard` uses the three-pane workspace layout and must enforce authentication on the server.
- Use Next.js 16 App Router Server Components by default. Add `"use client"` only for hooks, browser APIs, form state, or interactive client behavior.

## Sessions and Authorization

- Use the dual-layer session engine in `lib/auth/session.ts`. `getVerifiedSession()` is the required boundary for every protected page and protected API route.
- Layer 1 is the five-minute in-memory session cache. Layer 2 is PostgreSQL verification of the `graft_session_token` session record. A cache hit never replaces authorization and database validation requirements.
- Set the session cookie as HTTP-only, `SameSite=Lax`, scoped to `/`, and `Secure` in production. Do not expose session tokens to client JavaScript.
- Enforce authorization at the user boundary for every repository, scan, finding, patch, and pull-request operation. Never trust a repository ID without checking its owning user.

## Data and Multi-Tenancy

- Use Prisma 7 through the `@prisma/adapter-pg` driver-adapter pattern with the Neon PostgreSQL connection pool. Keep Prisma clients and database operations on the server.
- Every domain model must relate directly to `User` through a required `userId`: `Session`, `Repository`, `ScanJob`, and `DeprecationFinding` are the current required models.
- User relations must use cascade deletion where specified so deleting a user removes that user's sessions and workspace data without leaving cross-tenant records.
- `DeprecationFinding` records must retain `originalCode` and `proposedCode` for reviewable modernization decisions.
- Keep Inngest functions, privileged GitHub operations, database clients, and secret access server-side.

## TypeScript and Visual System

- Use strict TypeScript with zero `any`, strict null checks, and explicit return types for exported functions and public APIs.
- Keep source configuration clean by excluding `.npm-cache`, `.next`, `node_modules`, build output, and generated artifacts from TypeScript analysis where appropriate.
- Use the Hyper Crimson Red tokens consistently: `#09060C` obsidian base, `#130D16` surface, `#261829` idle border, `#F43F5E` crimson glow, and `#FF2A5F` primary.
- Preserve the glowing status badges, crimson switches, radio selection cards, dynamic aura states, and spooky Kiroween 2026 Costume Contest styling. Prefer existing UI primitives over duplicate implementations.

## Hackathon Alignment

- The product belongs to the Kiroween 2026 Resurrection category by bringing obsolete and deprecated code back to life through safe modernization.
- The UI belongs to the Costume Contest through the Hyper Crimson spooky visual treatment. Keep the product story visible without weakening security or migration correctness.
