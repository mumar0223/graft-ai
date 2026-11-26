# Requirements Document

## Introduction

Source Codemods is the next step after Graft's current AST scanner. Today, Stage 2 parses JS/TS files with the TypeScript compiler API and flags deprecated APIs (`ReactDOM.render`, `next/router` inside the App Router, `new Buffer()`) as review-only findings, and the only automatic edit is the structural `package.json` upgrade. A user-approved AI snippet from Migration Studio is applied by the strict exact-once `applyExactSnippetEdit()` (`lib/ast/snippet-edit.ts`), which is not a recipe. This spec adds automatic, formatting-preserving source edits for the mechanical cases, plus the target repository's own typecheck as a verification gate. Nothing in this spec is built yet; no code runs the target repository's `tsc` today.

## Glossary

- **Rule hit**: A node matched by a Stage 2 rule, stored as a finding with file, line, and matched text.
- **Recipe**: A deterministic transformation for one rule ID that edits only the matched node's text span.
- **Span edit**: A replacement of the exact `[start, end)` character range of a syntax node, leaving every other character of the file unchanged.
- **Source fingerprint**: A SHA-256 hash of the file content the recipe was computed against.

## Requirements

### Requirement 1: Recipe Registry

**User Story:** As a maintainer, I want each mechanical deprecation to have a known, deterministic fix, so that I can apply it without hand-editing every file.

#### Acceptance Criteria

1. WHEN a rule hit's rule ID has a registered recipe THE SYSTEM SHALL compute the fix as span edits on the parsed syntax tree.
2. WHEN a rule hit has no recipe or its syntax is ambiguous THE SYSTEM SHALL keep it as a review-only finding and change nothing.
3. WHEN the same file content, rule set, and parser version are processed twice THE SYSTEM SHALL produce byte-identical output.

### Requirement 2: First Recipes

**User Story:** As a React and Node.js maintainer, I want the most common legacy calls rewritten for me.

#### Acceptance Criteria

1. WHEN `ReactDOM.render(element, container)` is found on React 18+ THE SYSTEM SHALL rewrite it to `createRoot(container).render(element)` and add `import { createRoot } from "react-dom/client"` once per file.
2. WHEN `new Buffer(x)` is found THE SYSTEM SHALL rewrite a string or array argument to `Buffer.from(x)` and a numeric argument to `Buffer.alloc(x)`, and SHALL leave any other argument for review.
3. WHEN `next/router` is imported inside the App Router THE SYSTEM SHALL flag it for review only, because `useRouter` from `next/navigation` has a different API.

### Requirement 3: Edit Safety

**User Story:** As a reviewer, I want proof that an automatic edit changed only what it claims.

#### Acceptance Criteria

1. WHEN a recipe produces an edit THE SYSTEM SHALL re-parse the file and reject the edit if it introduces parse errors.
2. WHEN a recipe produces an edit THE SYSTEM SHALL reject it if any character outside the declared spans changed, or if the file's exported names changed.
3. WHEN the file on the default branch no longer matches the recorded source fingerprint THE SYSTEM SHALL re-run the rule on the current content before writing, and SHALL refuse if the hit is gone.

### Requirement 4: Target Typecheck Gate

**User Story:** As a maintainer, I want the change compiled against my real project before a pull request exists.

#### Acceptance Criteria

1. WHEN a repository has a `tsconfig.json` THE SYSTEM SHALL install dependencies with `--ignore-scripts` from the detected lockfile and run the project's own `tsc --noEmit` in the E2B micro-VM, with commands chosen by the server from the repository's config and never by the model.
2. WHEN the typecheck fails THE SYSTEM SHALL let the AI repair only the edited files, rejecting repairs that add `@ts-ignore`, `@ts-nocheck`, or `as any`, or that touch `tsconfig.json` or `package.json` scripts.
3. WHEN install plus typecheck would exceed one serverless request THE SYSTEM SHALL split the work into separate durable steps that reconnect to the same sandbox.

### Requirement 5: Property-Based Coverage

**User Story:** As the developer, I want recipes tested against generated input, not only hand-written examples.

#### Acceptance Criteria

1. WHEN recipes are tested THE SYSTEM SHALL check with fast-check that output always parses, applying a recipe twice equals applying it once, and no character outside the spans changes.
