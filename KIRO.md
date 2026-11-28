# How Kiro Built Graft

Graft is one developer's project, built in Kiro IDE between November 8 and the Kiroween 2026 deadline. This page explains how specs, steering, hooks, a custom agent, and property-based tests made that possible, with examples taken from the repository itself.

## The scale

| | |
| :--- | :--- |
| Source | 246 TypeScript/TSX files, about 54,000 lines |
| Product surface | 18 pages, 37 API routes, 12 Prisma models |
| Durable workflows | 4 Inngest functions, including the 5-stage pipeline and per-repository schedules |
| AI tooling | 20 Agent Studio tools, parallel sub-agents, in-chat PR approval cards |
| Kiro artifacts | 4 specs (12 documents), 5 steering docs (about 650 rules), 4 agent hooks, 1 custom agent |
| Tests | 66 Vitest tests, including fast-check property-based tests |
| History | 41 commits, all inside the submission period |

A durable pipeline, a sandbox gate, approval-gated GitHub writes, a TypeScript-compiler AST scanner, and a 3D architecture map would normally be a team's quarter. Kiro made it one person's month, because the rules lived in steering instead of in my head, and every save was checked by a hook.

## Specs: plan first, then hold the plan accountable

Each subsystem has a spec in `.kiro/specs/` with `requirements.md` (EARS-style acceptance criteria), `design.md`, and `tasks.md` with a wave-based dependency graph:

- `code-migration`: the five-stage pipeline, Migration Studio, Agent Studio, and the PR engine
- `dependency-modernization`: manifest audits, OSV-backed Security Watch, remediation PRs
- `repository-intelligence`: GitHub import, source scanning, Codebase Doctor, the 3D map
- `source-codemods`: the next step, automatic source codemods; every task is open

Compared with vibe coding, the specs gave every Kiro session the same plan and the same definition of done. When a session ended, the next one started from `tasks.md`, not from memory.

The specs are also honest about scope. A checked task is built; an unchecked task is roadmap, with a note on how much exists today. Keeping that true is the custom agent's job (below).

## Steering: rules that stopped regressions before they happened

Five steering docs in `.kiro/steering/` load into every Kiro session:

| File | What it governs |
| :--- | :--- |
| `architecture.md` | Routes, sessions, Prisma, Inngest workflows, the pipeline's stage contracts, query hygiene |
| `design-system.md` | The Hyper Crimson on Deep Obsidian system, layout sizes, skeletons |
| `modernization-rules.md` | Detection separate from transformation, determinism, approval before writes |
| `security-and-sandbox.md` | Token handling, user-scoped queries, the E2B boundary, webhook signatures |
| `testing-strategy.md` | Required gates and what each feature must be tested for |

The strategy that made the biggest difference: **write steering as testable rules with exact names, never as aspirations.** "Be secure" changes nothing. "Never pass `session.user` to a client component; build props with `toClientSafeUser()`" changes every file Kiro writes.

Three examples from this repository:

1. **Tokens stayed on the server.** The rule that client components receive only `toClientSafeUser()` output caught that passing a raw session object would serialize `githubAccessToken` and the session token into the page payload. Every page now passes an allow-listed object.
2. **No cross-repository fallback.** The rule "a supplied `repositoryId` that the user does not own returns `null`" exposed that the AI tools' repository resolver quietly fell back to the user's first repository. It was fixed in the same change that slimmed its queries.
3. **Load only used columns.** The query-hygiene rules led to an audit of every Prisma read. The automations pipeline page loaded each repository's full 3D graph and file tree to render five fields; it now selects exactly those five, which fixed a slow loading screen.

## Hooks: every save is checked

`.kiro/hooks/` runs four `PostFileSave` hooks inside the IDE:

| Hook | Trigger | Command |
| :--- | :--- | :--- |
| Global TypeScript Guard (`verification.json`) | Any `.ts`/`.tsx` save | `npx tsc --noEmit` |
| Lint Inngest Workflows (`analyzer-integration.json`) | `lib/inngest/functions/*.ts` | `npx eslint lib/inngest/functions` |
| Verify Migration Recipes (`migration-integration.json`) | `prisma/schema.prisma` | `npx prisma generate` |
| Run Unit and Property Tests (`unit-tests.json`) | `lib/ast/`, `lib/automation/`, `tests/` | `npx vitest run` |

The loop this creates: Kiro edits a file, the hook runs, and a failure is fixed in the same session instead of piling up. Across 54,000 lines, type errors never accumulated into a broken build.

## Custom agent: the Spec Auditor

`.kiro/agents/spec-auditor.md` is a read-only agent with one job: check every checked task in `.kiro/specs/` against the real code, and flag claims that are not built. It returns a count per spec and a table of overclaimed and under-claimed tasks with file and line evidence. It can only read files, so it can never "fix" the code to match a claim.

I built it after finding by hand that some checked tasks described work that did not exist. Its first full run audited 251 checked tasks and flagged 15 more overclaims I had missed, each with evidence. Some examples:

- The health score was a Gemini estimate clamped to 60–99, not the "deterministic" score the task claimed (`lib/ai/codebase-doctor.ts`).
- `lastScanAt` was set when a sweep was dispatched, so an unscanned repository could look scanned.
- Repository counters that the dashboard reads (`outdatedDepsCount`) are never written.

Every flagged task was reworded or unchecked, with a note that says "Found by spec-auditor". Then I fixed the biggest ones in code: the health score is now deterministic (`lib/automation/health-score.ts`, with property tests that more problems can never raise it), `lastScanAt` is written only after Stage 2 actually reads the source tree, the dashboard counters are written every sweep, and the 3D map no longer invents sample files when GitHub is unreachable. Each fixed task was re-checked with its evidence. The rest stay as honest roadmap items.

To run it: in Kiro IDE, open the agent picker in the chat input and choose **spec-auditor**, then ask "audit all specs".

## Property-based testing: the bug the unit tests missed

`tests/properties.test.ts` uses fast-check to test the parts where hand-picked examples are not enough:

- The `package.json` codemod always yields valid JSON that passes the invariant check, is idempotent, and never touches a package it was not asked to change.
- The AST scanner never throws on arbitrary text and reports only line numbers inside the file.
- Daily schedules land in the future, within 24 hours, at the chosen local time, for every UTC offset from −14 h to +12 h.

**This is the moment Kiro surprised me.** On its first run, the manifest property failed after 73 generated cases, and fast-check shrank the failure to this:

```json
{ "dependencies": { "y": "~0.0.0" }, "devDependencies": { "y": "0.0.0" } }
```

A package declared in both sections with different constraints made the invariant check reject a correct edit, because it expected one value per package name. Every hand-written unit test had passed. The fix keys expected versions by section, and the counterexample is kept as a named regression test in `tests/manifest-edit.test.ts`.

The idempotence property for `toPackageName()` later caught a second bug on a random run: an import specifier containing a space, such as `"a /b"`, returned `"a "`, and reading that again returned `"a"`. Real package names never contain whitespace, so `toPackageName()` now rejects it, and the case is a named regression test in `tests/source-scanner.test.ts`.

## How the AI work was structured

- **Kiro builds; the product's AI explains.** In the pipeline, version changes are deterministic code. Gemini writes only the upgrade notes, grounded in the real files that import each package.
- **Nothing reaches GitHub without a gate.** Every write goes through one PR engine that re-runs the sandbox check on the exact files, and with Auto-Open PRs off (the default), a human click is required.
- **Honesty is enforced, not hoped for.** Steering says what must be true, hooks check it on save, property tests check it on generated input, and the Spec Auditor checks the specs against the code.
