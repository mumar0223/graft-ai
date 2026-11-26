# Implementation Plan

## Overview

Roadmap for automatic source codemods on top of the existing Stage 2 AST scanner. None of these tasks is built yet; they start from `lib/ast/source-scanner.ts`, `lib/ast/manifest-edit.ts`, and `lib/ast/snippet-edit.ts`, which already exist and are tested.

## Tasks

- [ ] 1. Add finding fingerprints.
  - [ ] 1.1 Add nullable `ruleId`, `startOffset`, `endOffset`, `sourceSha`, and `parserVersion` columns to `DeprecationFinding`.
  - [ ] 1.2 Record them for every Stage 2 rule hit.
- [ ] 2. Build the recipe registry and edit applier.
  - [ ] 2.1 Define `SpanEdit`, `Recipe`, and the registry keyed by rule ID.
  - [ ] 2.2 Apply non-overlapping span edits and add imports once per file.
  - [ ] 2.3 Reject edits that add parse errors, change characters outside the spans, or change exported names.
- [ ] 3. Ship the first recipes.
  - [ ] 3.1 `react/dom-render` → `createRoot(container).render(element)` with the `react-dom/client` import.
  - [ ] 3.2 `node/new-buffer` → `Buffer.from()` or `Buffer.alloc()` by argument type, refusing anything else.
  - [ ] 3.3 Keep `next/router-in-app-dir` review-only. (It stays review-only for automatic recipes, though a user can still approve an AI snippet for it through Migration Studio, applied by `applyExactSnippetEdit()`.)
- [ ] 4. Wire recipes into the pipeline.
  - [ ] 4.1 Stage 3 adds recipe output to the candidate files next to the package.json edit.
  - [ ] 4.2 The push engine re-checks the source fingerprint and re-runs the rule on changed files before writing.
- [ ] 5. Add the target typecheck gate.
  - [ ] 5.1 Detect the package manager from the lockfile and run install with `--ignore-scripts` in E2B.
  - [ ] 5.2 Run the repository's `typecheck` script or `tsc --noEmit` in a separate durable step on the same sandbox.
  - [ ] 5.3 Limit AI repair to edited files and block `@ts-ignore`, `@ts-nocheck`, `as any`, and config or script changes.
- [ ] 6. Test recipes.
  - [ ] 6.1 Unit tests for each recipe's rewrite, unchanged input, and refusals.
  - [ ] 6.2 fast-check properties: output parses, idempotent, untouched outside spans.

## Notes

- Every task is open roadmap work. `.kiro/agents/spec-auditor.md` can confirm that nothing here is checked before it is built.
- Waves follow the task order: each top-level task depends on the previous one, and its sub-tasks are independent.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 3, "tasks": ["4.1", "4.2"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3"] },
    { "id": 5, "tasks": ["6.1", "6.2"] }
  ]
}
```
