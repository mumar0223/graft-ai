---
inclusion: always
---

# Architecture Rules

## Route Groups and Navigation

- Keep `app/page.tsx` as the public landing page at `/`. The implemented landing page has four sections: hero and dual-window showcase, capability pipeline, live modernization slider, and the minimalist CTA footer.
- Keep authentication screens in `app/(auth)/`: `/login` and `/signup`. Authenticated users must be redirected to `/dashboard`; unauthenticated users must not reach protected workspace routes.
- Keep the protected product cockpit in `app/(app)/`: `/dashboard` uses the two-panel workspace layout, with a fixed 250px left sidebar and a full-width analytics main panel, and must enforce authentication on the server.
- Use Next.js 16 App Router Server Components by default. Add `"use client"` only for hooks, browser APIs, form state, or interactive client behavior.

## Typography and Visual System

- Use modern clean sans-serif typography everywhere: `var(--font-geist-sans)` with the system fallback stack `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`.
- Do not use serif fonts in headings, inputs, cards, navigation, page copy, or new components. Use the configured Geist Mono family only for code-like labels where appropriate.
- Use the Hyper Crimson Red and Deep Obsidian tokens consistently: `#09060C` obsidian base, `#130D16` surface, `#261829` idle border, `#F43F5E` crimson glow, and `#FF2A5F` primary.
- Preserve the glowing status badges, crimson switches, radio selection cards, dynamic aura states, and Kiroween 2026 Costume Contest styling. Prefer existing UI primitives over duplicate implementations.

## Landing Navbar, Hydration, and URL Behavior

- Use `components/navigation/landing-navbar.tsx` for the public landing navigation and pass the server-side session snapshot into it.
- At `scrollY <= 20`, render the flush navbar at `top-0` with `max-w-7xl` (1280px), `h-[74px]`, transparent background, and no visible border.
- At `scrollY > 20`, render the navbar exactly one percent smaller with `max-w-[1265px]` and `h-[72px]`, rounded-full geometry, frosted obsidian translucency, `backdrop-blur-2xl`, and `border-white/[0.08]`.
- Use `useSession()` in the landing navbar and CTA controls. The hook fetches `/api/auth/session` on mount, revalidates on window focus, exposes `isAuthenticated`, `user`, `isLoading`, and `mutate`, and never exposes the session token to client code.
- Use programmatic `scrollToSection()` smooth scrolling for landing-page navigation. Do not use hash anchors for these controls and do not mutate the browser URL with `#` fragments.
- Render `Dashboard →` for authenticated visitors and `Sign In` plus `Get Started` for guests. The hero and footer CTA controls route authenticated users to `/dashboard` and guests to `/signup`.

## Sessions and Authorization

- Use the dual-layer session engine in `lib/auth/session.ts`. `getVerifiedSession()` is the required boundary for every protected page and protected API route.
- Layer 1 is the five-minute in-memory session cache. A valid, unexpired Layer 1 hit is the immediate fast path and returns the cached user/session without a redundant database query. A cache miss or expired entry must fall through to Layer 2 PostgreSQL verification of the `graft_session_token` session record.
- Set the session cookie as HTTP-only, `SameSite=Lax`, scoped to `/`, and `Secure` in production. Do not expose session tokens to client JavaScript.
- Use the implemented endpoints `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, and `/api/auth/session`; keep `/login` and `/signup` glassmorphic and redirect successful authentication to `/dashboard`.
- Passwords must use PBKDF2 with a fresh cryptographically random 16-byte salt and constant-time verification.
- Login and signup handlers must catch database credential failures such as Prisma `P1000`, return a clear user-facing response, and keep connection details and secrets out of logs and response bodies.

## Database, Connection Pool, and Multi-Tenancy

- Use Prisma 7 through the `@prisma/adapter-pg` driver-adapter pattern with the PostgreSQL pool configured in `lib/prisma.ts` and `prisma.config.ts`. Keep Prisma clients and database operations on the server.
- Detect Neon connection strings and configure the pool with Neon SSL support. Keep `max: 10`, `idleTimeoutMillis: 30000`, and `connectionTimeoutMillis: 5000` explicit.
- Register an idle-pool error listener to prevent unhandled PostgreSQL client errors. Reuse the pool and Prisma client through the development global cache without creating duplicate pools.
- Every domain model must relate directly to `User` through a required `userId`: `Session`, `Repository`, `ScanJob`, and `DeprecationFinding` are the current required models.
- User relations must use cascade deletion where specified so deleting that user's sessions and workspace data does not leave cross-tenant records.
- `DeprecationFinding` records must retain `originalCode` and `proposedCode` for reviewable modernization decisions.
- Keep Inngest functions, privileged GitHub operations, database clients, and secret access server-side.
- Keep the registered workflows in `lib/inngest/functions/modernization.ts`: `ingestRepository`, `scanAstDeprecations`, `nightlyModernizationCron`, and `verifyPullRequest`. The nightly cron remains `0 0 * * *`.

## TypeScript

- Use strict TypeScript with zero `any`, strict null checks, and explicit return types for exported functions and public APIs.
- Keep source configuration clean by excluding `.npm-cache`, `.next`, `node_modules`, build output, and generated artifacts from TypeScript analysis where appropriate.

## Hackathon Alignment

- The product belongs to the Kiroween 2026 Resurrection category by bringing obsolete and deprecated code back to life through safe modernization.
- The UI belongs to the Costume Contest through the Hyper Crimson spooky visual treatment. Keep the product story visible without weakening security or migration correctness.

## Dashboard Operations Architecture

- Treat `components/dashboard/` as the telemetry and operations layer. The dashboard must not contain AI chat interfaces, prompt inputs, model badges, agent suggestion pills, or a right sidebar.
- Keep `app/(app)/dashboard/layout.tsx` responsible for the verified session guard, `/login` redirect, fixed sidebar placement, and the two-panel full-height shell.
- Keep `app/(app)/dashboard/page.tsx` responsible for the verified session guard and user-scoped repository query before rendering `DashboardCockpit`.
- Keep the main panel full-width after the fixed 250px sidebar. The dashboard navbar is 64px high and the cockpit owns the vertical analytics scroll area.
- Keep dashboard telemetry focused on user state, repository health, deprecation counts, nightly sweep history, verified pull requests, repository tables, and deprecation audit tables.
