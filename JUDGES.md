# Judge's Guide

Graft finds the ghosts in a repository, shows which files they haunt, verifies the fix in a sandbox, and opens a pull request only after you approve it. This page gets you through the one flow that matters in about five minutes.

Login details for a demo account are in the private Devpost submission form. The demo account has a repository already connected.

## The hero flow

1. **Security Watch** (sidebar). Open the demo repository. It lists packages with known advisories, the versions to avoid, and the safe target for each. If it shows no advisories, the repository's packages are already safe. That is a valid result, not a bug.
2. **Nightly Automations → Run Sweep.** Watch the five stages run live. Each stage's timer, tool calls, and logs come from that stage's own saved record.
3. **Click Stage 2, Deep AST Archaeologist.** Its log reports what the TypeScript compiler actually parsed in that run: files parsed out of the repository's total, each rule's hit count (with the first file and line when there is a hit), and which files import each package being upgraded.
4. **Stage 5 → See Code Diff.** Migration Studio shows the exact `package.json` change. Only the targeted version values change; ranges, tags, and `file:`/`workspace:` references are left alone on purpose.
5. **Approve & Push to GitHub.** Graft re-runs the sandbox gate on that exact file, then opens the pull request. The PR body lists each version change, its blast radius, Gemini's upgrade notes, and the verification result.

Nothing reaches GitHub before step 5. Approve opens a real pull request on the demo repository, and you are free to do it.

Please leave Auto-Open PRs off in Settings, so every pull request still needs the Approve click.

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
npm test          # 55 tests, including fast-check property tests
npx tsc --noEmit
```

`tests/source-scanner.test.ts` checks each rule on real code samples, and `tests/health-and-snippet.test.ts` proves the health score is deterministic and that a source edit never touches anything outside its span.

## What works today, and what's next

See "What works today, and what's next" in the [README](README.md#what-works-today-and-whats-next). In short: AST scanning and code findings are real for JS/TS, and the only automatic edit is the structural `package.json` upgrade. Automatic source codemods and running the target repository's own typecheck are planned in `.kiro/specs/source-codemods/`.
