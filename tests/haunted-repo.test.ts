/**
 * Keeps the demo honest: scanning examples/haunted-repo with the real scanner must
 * find exactly the ghosts its README promises.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { majorFromConstraint, scanSourceFile, summarizeScans } from "@/lib/ast/source-scanner";
import { selectScannablePaths } from "@/lib/ast/repo-source-scan";
import { updatePackageJsonVersions } from "@/lib/ast/manifest-edit";

const ROOT = join(process.cwd(), "examples", "haunted-repo");
const FILES = ["src/index.tsx", "src/App.tsx", "app/dashboard/page.tsx", "lib/api.ts", "lib/legacy-hash.js", "README.md"];
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");

describe("examples/haunted-repo", () => {
  const pkgText = read("package.haunted.json");
  const pkg = JSON.parse(pkgText) as { dependencies: Record<string, string>; devDependencies: Record<string, string> };
  const majors = Object.fromEntries(
    Object.entries({ ...pkg.dependencies, ...pkg.devDependencies }).map(([k, v]) => [k, majorFromConstraint(v)])
  );
  const paths = selectScannablePaths(FILES);
  const summary = summarizeScans(paths.map((p) => scanSourceFile(p, read(p), { dependencyMajors: majors })));

  it("hits all three deprecated-API rules at the documented files", () => {
    expect(summary.hits.map((h) => `${h.ruleId} ${h.path}`).sort()).toEqual([
      "next/router-in-app-dir app/dashboard/page.tsx",
      "node/new-buffer lib/legacy-hash.js",
      "react/dom-render src/index.tsx",
    ]);
  });

  it("reports the documented blast radius", () => {
    expect(summary.importersByPackage.lodash?.sort()).toEqual(["app/dashboard/page.tsx", "lib/api.ts"]);
    expect(summary.importersByPackage.axios).toEqual(["lib/api.ts"]);
    expect(summary.importersByPackage.uuid).toEqual(["lib/legacy-hash.js"]);
  });

  it("leaves the uuid range alone in the manifest edit", () => {
    const edit = updatePackageJsonVersions(pkgText, [
      { name: "react", version: "19.2.0" },
      { name: "uuid", version: "11.0.0" },
    ]);
    expect(edit.applied.map((a) => a.name)).toEqual(["react"]);
    expect(edit.skipped).toEqual([{ name: "uuid", reason: 'constraint ">=3.0.0" is not a plain version' }]);
  });
});
