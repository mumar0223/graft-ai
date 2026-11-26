# Judge's Guide

Graft finds the ghosts in a repository, shows which files they haunt, verifies the fix in a sandbox, and opens a pull request only after you approve it. This page gets you through the one flow that matters in about five minutes.

Login details for a demo account are in the private Devpost submission form. The demo account has a deliberately outdated repository (`examples/haunted-repo/`) already connected.

## The hero flow

1. **Security Watch** (sidebar). Open the haunted repository. It lists packages with known advisories, such as `axios` 0.21, the versions to avoid, and the safe target for each.
2. **Nightly Automations → Run Sweep.** Watch the five stages run live. Each stage's timer, tool calls, and logs come from that stage's own saved record.
3. **Click Stage 2, Deep AST Archaeologist.** Its log reports what the TypeScript compiler actually parsed in that run: files parsed out of the repository's total, each rule's hit count with its first file and line (`ReactDOM.render`, `next/router` inside `app/`, `new Buffer()`), and which files import each package being upgraded.
4. **Stage 5 → See Code Diff.** Migration Studio shows the exact `package.json` change. Only the targeted version values changed; the `uuid` range (`>=3.0.0`) was left alone on purpose, because it is not a plain version.
5. **Approve & Push to GitHub.** Graft re-runs the sandbox gate on that exact file, then opens the pull request. The PR body lists each version change, its blast radius, Gemini's upgrade notes, and the verification result.

Nothing reaches GitHub before step 5. Auto-Open PRs is off by default.

## Where the Kiro work lives

| What | Where |
| :--- | :--- |
| The full story | [KIRO.md](KIRO.md) |
| Specs (requirements, design, tasks) | `.kiro/specs/` — checked tasks are built, unchecked tasks are the roadmap |
| Steering docs | `.kiro/steering/` |
| Agent hooks | `.kiro/hooks/` |
| Custom agent | `.kiro/agents/spec-auditor.md` |
| Property-based tests | `tests/properties.test.ts`, plus the regression it found in `tests/manifest-edit.test.ts` |

## Check the claims yourself

```bash
npm install
npm test          # 47 tests, including fast-check properties and the haunted-repo check
npx tsc --noEmit
```

`tests/haunted-repo.test.ts` runs the real scanner over `examples/haunted-repo/` and asserts it finds exactly the ghosts that repository's README promises.

## What works today, and what's next

See "What works today, and what's next" in the [README](README.md#what-works-today-and-whats-next). In short: AST scanning and code findings are real for JS/TS, and the only automatic edit is the structural `package.json` upgrade. Automatic source codemods and running the target repository's own typecheck are planned in `.kiro/specs/source-codemods/`.
