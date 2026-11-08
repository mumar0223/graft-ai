---
inclusion: always
---

# Modernization Rules

- All source-code transformations must operate on an AST using the TypeScript Compiler API, Babel parser/traverse/generator, or an equivalent syntax-aware implementation.
- Never use regular-expression search-and-replace to modify code files. Regex may be used for reporting, discovery, or non-code metadata checks, but never as the code transformation mechanism.
- Codemods must preserve comments and formatting whenever the selected printer supports it and must fail safely when the syntax is unsupported or ambiguous.
- Every codemod must produce a deterministic, isolated, reversible unified diff. The same input, configuration, and tool version must produce the same patch.
- Keep transformations scoped to the selected repository and migration rule. Do not make unrelated formatting or dependency changes.
- Record the rule identifier, source fingerprint, tool version, and transformation outcome with each generated patch.
- Validate transformed syntax before a patch can proceed to review or pull-request creation.
