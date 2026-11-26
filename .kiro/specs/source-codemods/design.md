# Design Document

## Overview

Source Codemods extends the existing AST engine in `lib/ast/` from detection to deterministic repair for mechanical rules. It reuses the Stage 2 scanner's parsed tree and rule IDs, adds a recipe registry that returns span edits, validates each edit with invariant checks, and adds the target repository's own typecheck to Stage 4. Detection stays separate from transformation: a rule hit never changes code by itself.

## Architecture

```mermaid
flowchart LR
    S2["Stage 2: scanSourceFile() rule hits"] --> R{"Recipe registered for ruleId?"}
    R -->|no| F["Review-only finding"]
    R -->|yes| E["Recipe: span edits on the syntax tree"]
    E --> V["Invariants: re-parse, untouched outside spans, same exports"]
    V -->|fail| F
    V -->|pass| S3["Stage 3 candidate files"]
    S3 --> T["Stage 4: npm ci --ignore-scripts + tsc --noEmit in E2B"]
    T -->|pass| S5["Stage 5: push exactly these files"]
    T -->|fail| AI["Bounded AI repair of edited files only, with AST guards"] --> T
```

## Components and Interfaces

### Recipe Registry (`lib/ast/recipes.ts`, planned)

```text
interface SpanEdit { start: number; end: number; text: string }
interface RecipeResult { edits: SpanEdit[]; addImports: Array<{ from: string; names: string[] }> } | { refuse: string }
type Recipe = (sf: ts.SourceFile, hit: AstRuleHit) => RecipeResult
```

Recipes are pure functions keyed by rule ID. They never print a whole file, so comments and formatting outside the spans are preserved byte for byte.

### Edit Applier and Invariants (`lib/ast/apply-edits.ts`, planned)

Applies non-overlapping span edits from the end of the file backwards, then re-parses and compares: parse diagnostics must not increase, every character outside the spans must match, and the set of exported names must be equal.

### Finding Fingerprints

Adds nullable `ruleId`, `startOffset`, `endOffset`, `sourceSha`, and `parserVersion` columns to `DeprecationFinding` so a later push can confirm the file is unchanged before writing.

### Target Typecheck Gate

Extends `lib/sandbox/e2b-verifier.ts` with a server-selected command list (package manager from the lockfile, then the repository's `typecheck` script or `tsc --noEmit`). Install and typecheck run in separate Inngest steps that reconnect to the same sandbox by ID, so each step fits a Vercel Hobby request.

## Error Handling

Any refusal, invariant failure, fingerprint mismatch, or failed typecheck leaves the finding review-only and writes nothing to GitHub. Diagnostics stay redacted and capped, as in the current verifier.

## Testing Strategy

Unit tests per recipe (expected rewrite, unchanged input, refusal cases) and fast-check properties for parse-ability, idempotence, and untouched-outside-spans, following `tests/properties.test.ts`.
