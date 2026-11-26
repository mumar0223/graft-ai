# Design Document

## Overview

Source Codemods extends the existing AST engine in `lib/ast/` from detection to deterministic repair for mechanical rules. It reuses the Stage 2 scanner's parsed tree and rule IDs, adds a recipe registry that returns span edits, validates each edit with invariant checks, and adds the target repository's own typecheck to Stage 4. Detection stays separate from transformation: a rule hit never changes code by itself.

Today no recipe exists. The only automatic edit is the structural `package.json` upgrade (`lib/ast/manifest-edit.ts`). A user-approved AI snippet from Migration Studio is applied by `applyExactSnippetEdit()` in `lib/ast/snippet-edit.ts`, which requires the original snippet to occur exactly once, keeps every other character identical, and refuses JS/TS results with more syntax errors. That helper is a safety net, not a recipe; its `countParseErrors()` can back the re-parse invariant below.

## Architecture

The diagram shows the planned flow. Stages 1, 2, and 5 already exist; the recipe, invariant, and target-typecheck boxes are planned.

```mermaid
flowchart LR
    S2["Stage 2: scanSourceFile() rule hits"] --> R{"Recipe registered for ruleId?"}
    R -->|no| F["Review-only finding"]
    R -->|yes| E["Recipe: span edits on the syntax tree"]
    E --> V["Invariants: re-parse, untouched outside spans, same exports"]
    V -->|fail| F
    V -->|pass| S3["Stage 3 candidate files (next to the package.json edit)"]
    S3 --> I["Stage 4: checkManifestInvariants() + E2B ecosystem check"]
    I --> T["Stage 4 (planned): install --ignore-scripts + target tsc --noEmit in E2B"]
    T -->|pass| S5["Stage 5: STAGED, or PR engine with second gate run when autoOpenPRs is on"]
    T -->|fail| AI["Bounded AI repair of edited files only, with AST guards"] --> T
```

## Components and Interfaces

### Recipe Registry (`lib/ast/recipes.ts`, planned)

Recipes are pure functions keyed by rule ID (types in Data Models). They never print a whole file, so comments and formatting outside the spans are preserved byte for byte.

### Edit Applier and Invariants (`lib/ast/apply-edits.ts`, planned)

Applies non-overlapping span edits from the end of the file backwards, then re-parses and compares: parse diagnostics must not increase, every character outside the spans must match, and the set of exported names must be equal.

### Finding Fingerprints

Stores the fingerprint columns described in Data Models so a later push can confirm the file is unchanged before writing.

### Target Typecheck Gate

Extends `lib/sandbox/e2b-verifier.ts` with a server-selected command list (package manager from the lockfile, then the repository's `typecheck` script or `tsc --noEmit`). Install and typecheck run in separate Inngest steps that reconnect to the same sandbox by ID, so each step fits a Vercel Hobby request.

## Data Models

### DeprecationFinding additions (planned, all nullable)

| Column | Type | Meaning |
| --- | --- | --- |
| `ruleId` | `String?` | Stable scanner rule ID, for example `react/dom-render`. |
| `startOffset` | `Int?` | Start of the matched node's `[start, end)` character range. |
| `endOffset` | `Int?` | End of the matched node's character range. |
| `sourceSha` | `String?` | SHA-256 of the file content the hit was found in (the source fingerprint). |
| `parserVersion` | `String?` | TypeScript compiler version used for the parse. |

The columns are nullable so existing manifest findings and older rule hits stay valid. Stage 2 fills them for every rule hit.

### Recipe types (planned, `lib/ast/recipes.ts`)

```text
interface SpanEdit {
  start: number        // inclusive character offset
  end: number          // exclusive character offset
  text: string         // replacement text
}

type RecipeResult =
  | { edits: SpanEdit[]; addImports: Array<{ from: string; names: string[] }> }
  | { refuse: string } // reason; the finding stays review-only

type Recipe = (sf: ts.SourceFile, hit: AstRuleHit) => RecipeResult
```

`AstRuleHit` is the existing scanner hit from `lib/ast/source-scanner.ts`. The registry is a `Record<ruleId, Recipe>`; a rule ID without an entry is review-only.

## Correctness Properties

### Property 1: Output Re-Parses

For all source files and rule hits with a registered recipe, the edited file re-parses with no more syntax errors than the original.

**Validates: Requirements 3.1, 5.1**

### Property 2: Idempotent Recipes

For all source files, applying a recipe to its own output changes nothing, so applying it twice equals applying it once.

**Validates: Requirements 5.1**

### Property 3: Untouched Outside Spans

For all recipe results, every character outside the declared `SpanEdit` ranges and added imports is identical to the original file.

**Validates: Requirements 3.2, 5.1**

### Property 4: Exports Unchanged

For all edited files, the set of exported names equals the set before the edit.

**Validates: Requirements 3.2**

### Property 5: Refusals Never Reach GitHub

For all recipe refusals, invariant failures, and source fingerprint mismatches, no branch, commit, or pull request is written and the finding stays review-only.

**Validates: Requirements 1.2, 3.1, 3.2, 3.3**

### Property 6: Deterministic Output

For all inputs with the same file content, rule set, and parser version, the recipe output is byte-identical.

**Validates: Requirements 1.3**

## Error Handling

Any refusal, invariant failure, fingerprint mismatch, or failed typecheck leaves the finding review-only and writes nothing to GitHub. Diagnostics stay redacted and capped, as in the current verifier.

## Testing Strategy

Unit tests per recipe (expected rewrite, unchanged input, refusal cases) and fast-check properties for parse-ability, idempotence, and untouched-outside-spans, following `tests/properties.test.ts` and the existing span property for `applyExactSnippetEdit()` in `tests/health-and-snippet.test.ts`.
