---
inclusion: always
---

# Modernization Rules

- All code transformations must use syntax-aware AST visitors through the TypeScript Compiler API, Babel parser/traverse/generator, or an equivalent compiler API.
- Never use regular-expression search-and-replace to modify code. Regex may support discovery or reporting, but it must never rewrite source code, schemas, or codemod targets.
- Every deprecation scan must persist a `DeprecationFinding` with a stable rule identity, source location, severity, evidence, `originalCode`, and `proposedCode`.
- Codemods must preserve comments and formatting where supported, fail safely on unsupported or ambiguous syntax, and leave unrelated files unchanged.
- Every generated patch must be deterministic, isolated, reversible, and represented as a unified diff. The same revision, rule set, and tool version must produce the same patch.
- Record the rule ID, source fingerprint, parser or tool version, and transformation outcome with each patch. Validate transformed syntax before review or pull-request creation.
- Keep the implemented Inngest workflow names stable: `ingestRepository`, `scanAstDeprecations`, `nightlyModernizationCron`, `verifyPullRequest`, and `scheduledRepositorySweep`.
- Run the Inngest nightly modernization fan-out at `0 0 * * *` across active monitored repositories. Use bounded concurrency, user authorization, and idempotency keys for every dispatched scan.
- Keep detection separate from transformation. Findings may recommend a migration, but only an approved AST codemod may change source files.
- Never use generated findings or proposed code as permission to bypass repository ownership, sandbox, validation, or pull-request gates.
