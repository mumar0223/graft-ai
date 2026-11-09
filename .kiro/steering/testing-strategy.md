---
inclusion: always
---

# Testing and Pull Request Rules

- Run `npx tsc --noEmit` automatically on TypeScript and TSX saves through the verification hook. A failed typecheck blocks the workflow until fixed.
- Validate the implemented public landing page at its four sections, including scroll-reactive navbar states, session-aware actions, smooth programmatic navigation, and the absence of hash mutation in navigation controls.
- Validate clean sans-serif typography across headings, inputs, cards, and navigation. Regression checks must reject newly introduced serif font declarations.
- Test `useSession()` with an initial server snapshot, a mount fetch, a window-focus revalidation, loading transitions, sanitized user data, and the `mutate()` refresh function.
- Test the Layer 1 session fast path, five-minute expiry, expired-session invalidation, Layer 2 database fallback, cookie lifecycle, and PBKDF2 verification.
- Test the Prisma pool configuration for Neon SSL detection, ten-connection maximum, 30-second idle timeout, connection timeout, global reuse, and idle-error handling.
- Test login and signup P1000 handling with redacted, user-friendly responses. Never assert or snapshot database credentials, `.env` paths, or raw Prisma error text.
- A modernization pull request may not be opened until `npx tsc --noEmit` exits with code 0 for the generated branch.
- Run isolated unit and regression suites for every AST rule and codemod before pull-request creation. Cover unchanged input, expected transformation, unsupported syntax, idempotence, and reversible output.
- Execute tests and generated migrations against untrusted target repositories only inside the restricted validation sandbox. Enforce timeouts, resource limits, cleanup, and redacted diagnostics.
- Validate every unified diff for syntax, scope, determinism, reversibility, and absence of secrets before publishing a branch.
- Keep fixtures small, deterministic, and secret-free. Include representative Pages Router, React 19, Next.js 16, Prisma 7, manifest, and lockfile cases when a rule targets them.
- Record failures with repository, scan, rule, and patch identifiers, but never record credentials or full secret-bearing environment values.
- Typechecking, rule tests, sandbox verification, and patch validation are required gates. A failed gate stops automated branch push and pull-request creation.

## Modernization Pipeline Validation

- Test manifest discovery for package.json, requirements.txt, pyproject.toml, Cargo.toml, and go.mod, including missing and malformed manifests.
- Test registry clients with npm, PyPI, crates.io, and Go Proxy fixtures. Verify batches of 15, concurrent requests within a batch, major/minor/patch/current classification, deprecation notices, and measured duration output.
- Validate every modernization stage writes only its own duration, logs, tool calls, status, and stage number to ScanJob state. Verify failures do not overwrite earlier stage logs.
- Test the SSE stream for initial state, changed snapshot de-duplication, final `done`, completed/failed closure, unauthorized access, missing repository ID, and client abort cleanup.
- Test automation route ownership checks, schedule persistence, recurrence encoding, exact time bounds, stage selection locking, and stage-specific duration rendering.
- Test CustomDropdown portal positioning, flip-up behavior, searchable filtering, autofocus, outside click, Escape, scroll/resize repositioning, option selection, and unmount cleanup.
- Keep AST codemod, sandbox, patch, and pull-request validation gates unchanged. A pipeline UI or simulated stage log is not evidence that a real branch or pull request was created.
