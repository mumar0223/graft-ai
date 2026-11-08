---
inclusion: always
---

# Architecture Rules

- Build with Next.js 16 App Router and React 19. Use Server Components by default. Add `"use client"` only when a component needs React hooks, browser APIs, or interactive client state.
- Use strict TypeScript. Do not use `any`, preserve strict null checks, and give exported functions and public APIs explicit return types.
- Use Prisma 7 through the driver-adapter pattern. Instantiate the client with `@prisma/adapter-pg` and the Neon PostgreSQL connection pool. Keep database access on the server.
- Use Better Auth for authentication and GitHub OAuth. Cache cookie-backed sessions for five minutes through the existing session utilities, while preserving authorization checks for every protected operation.
- Use the Hyper Crimson Red design tokens consistently: `#09060C` obsidian base, `#130D16` surface, `#261829` subtle border, `#F43F5E` crimson glow, and `#FF2A5F` primary accent.
- Preserve the visual language of glowing status badges, crimson switches, radio selection cards, and dynamic aura states. Prefer existing UI primitives over duplicate implementations.
- Keep Inngest orchestration in server-side functions and route handlers. Do not move secrets, database clients, or privileged GitHub operations into client bundles.
