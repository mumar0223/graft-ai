---
inclusion: always
---

# Testing and Pull Request Rules

- A modernization pull request may not be opened until `npx tsc --noEmit` exits with code 0 for the generated branch.
- Run isolated unit and regression suites for every AST rule and codemod before pull-request creation. Tests must cover unchanged input, expected transformation, unsupported syntax, and idempotence.
- Keep fixtures small, deterministic, and free of secrets. Include representative Next.js, React, Prisma, and dependency-version cases where a rule targets them.
- Validate generated unified diffs for syntax, scope, determinism, and reversibility before publishing a branch.
- Record failed validation with the repository, scan, rule, and patch identifiers, but never record credentials or full secret-bearing environment values.
- Run checks in the target-repository sandbox when they execute target code. Enforce timeouts and retain only approved diagnostic artifacts.
- Type checking, rule tests, and patch verification are required gates. A failed gate stops automated pull-request creation.
