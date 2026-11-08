---
inclusion: always
---

# Architecture Rules

## Route Groups and Navigation

- Keep `app/page.tsx` as the public landing page at `/`. The implemented landing page has four sections: hero and dual-window showcase, capability pipeline, live modernization slider, and the minimalist CTA footer.
- Keep authentication screens in `app/(auth)/`: `/login` and `/signup`. Authenticated users must be redirected to `/dashboard`; unauthenticated users must not reach protected workspace routes.
- Keep the protected product cockpit in `app/(app)/`: `/dashboard` uses the three-pane workspace layout and must enforce authentication on the server.
- Use Next.js 16 App Router Server Components by default. Add `"use client"` only for hooks, browser APIs, form state, or interactive client behavior.

## Typography and Visual System

- Use modern clean sans-serif typography everywhere: `var(--font-geist-sans)` with the system fallback stack `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
- Do not use serif fonts in headings, inputs, cards, navigation, page copy, or new components. Use the configured Geist Mono family only for code-like labels where appropriate.
- Use the Hyper Crimson Red and Deep Obsidian tokens consistently: `#09060C` obsidian base, `#130D16` surface, `#261829` idle border, `#F43F5E` crimson glow, and `#FF2A5F` primary.
- Preserve the glowing status badges, crimson switches, radio selection cards, dynamic aura states, and Kiroween 2026 Costume Contest styling. Prefer existing UI primitives over duplicate implementations.

## Landing Navbar and URL Behavior

- Use `components/navigation/landing-navbar.tsx` for the public landing navigation and pass the server-side `getVerifiedSession()` result into it.
- At `scrollY <= 20`, render the flush navbar at `top-0` with `max-w-7xl` (1280px), `h-[74px]`, transparent background, and no visible border.
- At `scrollY > 20`, render the navbar exactly one percent smaller with `max-w-[1265px]` and `h-[72px]`, rounded-full geometry, `bg-[#09060C]/40`, `backdrop-blur-2xl`, and `border-white/[0.08]`.
- Use programmatic `scrollToSection()` smooth scrolling for landing-page navigation. Do not use hash anchors for these controls and do not mutate the browser URL with `#` fragments.
- Render `Dashboard →` for authenticated visitors and `Sign In` plus `Get Started` for guests. The CTA footer routes authenticated users to `/dashboard` and guests to `/signup`.

## Sessions and Authorization

- Use the dual-layer session engine in `lib/auth/session.ts`. `getVerifiedSession()` is the required boundary for every protected page and protected API route.
- Layer 1 is the five-minute in-memory session cache. Layer 2 is PostgreSQL verification of the `graft_session_token` session record. A cache hit never replaces authorization and database validation requirements.
- Set the session cookie as HTTP-only, `SameSite=Lax`, scoped to `/`, and `Secure` in production. Do not expose session tokens to client JavaScript.
- Use the implemented endpoints `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/session`; keep `/login` and `/signup` glassmorphic and redirect successful authentication to `/dashboard`.
- Passwords must use PBKDF2 with a fresh cryptographically random 16-byte salt and constant-time verification.

## Data, Inngest, and Multi-Tenancy

- Use Prisma 7 through the `@prisma/adapter-pg` driver-adapter pattern with the PostgreSQL pool configured in `lib/prisma.ts` and `prisma.config.ts`. Keep Prisma clients and database operations on the server.
- Every domain model must relate directly to `User` through a required `userId`: `Session`, `Repository`, `ScanJob`, and `DeprecationFinding` are the current required models.
- User relations must use cascade deletion where specified so deleting a user removes that user's sessions and workspace data without leaving cross-tenant records.
- `DeprecationFinding` records must retain `originalCode` and `proposedCode` for reviewable modernization decisions.
- Keep Inngest functions, privileged GitHub operations, database clients, and secret access server-side.
- Keep the registered workflows in `lib/inngest/functions/modernization.ts`: `ingestRepository`, `scanAstDeprecations`, `nightlyModernizationCron`, and `verifyPullRequest`. The nightly cron remains `0 0 * * *`.

## TypeScript

- Use strict TypeScript with zero `any`, strict null checks, and explicit return types for exported functions and public APIs.
- Keep source configuration clean by excluding `.npm-cache`, `.next`, `node_modules`, build output, and generated artifacts from TypeScript analysis where appropriate.

## Hackathon Alignment

- The product belongs to the Kiroween 2026 Resurrection category by bringing obsolete and deprecated code back to life through safe modernization.
- The UI belongs to the Costume Contest through the Hyper Crimson spooky visual treatment. Keep the product story visible without weakening security or migration correctness.
