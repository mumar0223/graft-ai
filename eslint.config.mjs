import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Local, gitignored folders that are not part of the application source.
    ".npm-cache/**",
    "inngest-bin/**",
    "sample/**",
    "scripts/**",
    // Intentionally outdated demo repository for Graft to scan; not application source.
    "examples/**",
  ]),
]);

export default eslintConfig;
