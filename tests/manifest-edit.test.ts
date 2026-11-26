import { describe, expect, it } from "vitest";
import {
  checkManifestInvariants,
  nextVersionSpec,
  updatePackageJsonVersions,
} from "@/lib/ast/manifest-edit";

const PKG = `{
    "name": "demo",
    "version": "1.0.0",
    "scripts": { "dev": "next dev" },
    "dependencies": {
        "next": "^14.2.3",
        "react": "~18.2.0",
        "zod": "3.22.4",
        "local": "file:../local",
        "range": ">=1.0.0"
    },
    "devDependencies": {
        "typescript": "^5.4.0"
    }
}
`;

describe("nextVersionSpec", () => {
  it("keeps the original range operator", () => {
    expect(nextVersionSpec("^14.2.3", "16.0.1")).toBe("^16.0.1");
    expect(nextVersionSpec("~18.2.0", "19.0.0")).toBe("~19.0.0");
    expect(nextVersionSpec("3.22.4", "3.23.8")).toBe("3.23.8");
    expect(nextVersionSpec("^1.2", "2.0.0")).toBe("^2.0.0");
  });

  it("refuses constraints that are not a plain version", () => {
    for (const c of [">=1.0.0", "*", "latest", "file:../x", "workspace:*", "git+https://x", "1.x", "^1 || ^2"]) {
      expect(nextVersionSpec(c, "2.0.0")).toBeNull();
    }
  });

  it("refuses a target that is not a full version", () => {
    expect(nextVersionSpec("^1.0.0", "latest")).toBeNull();
    expect(nextVersionSpec("^1.0.0", "2.0")).toBeNull();
  });
});

describe("updatePackageJsonVersions", () => {
  it("updates only the targeted versions and keeps 4-space indentation and the trailing newline", () => {
    const result = updatePackageJsonVersions(PKG, [
      { name: "next", version: "16.0.1" },
      { name: "typescript", version: "5.9.2" },
    ]);
    expect(result.applied).toEqual([
      { name: "next", from: "^14.2.3", to: "^16.0.1", section: "dependencies" },
      { name: "typescript", from: "^5.4.0", to: "^5.9.2", section: "devDependencies" },
    ]);
    expect(result.content).toContain(`\n    "name": "demo"`);
    expect(result.content.endsWith("}\n")).toBe(true);
    const parsed = JSON.parse(result.content);
    expect(parsed.dependencies.next).toBe("^16.0.1");
    expect(parsed.dependencies.react).toBe("~18.2.0");
    expect(parsed.devDependencies.typescript).toBe("^5.9.2");
  });

  it("skips unsafe constraints and undeclared packages without changing the file", () => {
    const result = updatePackageJsonVersions(PKG, [
      { name: "local", version: "2.0.0" },
      { name: "range", version: "2.0.0" },
      { name: "missing", version: "1.0.0" },
    ]);
    expect(result.applied).toEqual([]);
    expect(result.content).toBe(PKG);
    expect(result.skipped.map((s) => s.name)).toEqual(["local", "range", "missing"]);
  });

  it("returns invalid JSON unchanged", () => {
    const result = updatePackageJsonVersions("{ not json", [{ name: "a", version: "1.0.0" }]);
    expect(result.content).toBe("{ not json");
    expect(result.skipped).toEqual([{ name: "a", reason: "invalid JSON" }]);
  });

  it("keeps tab indentation", () => {
    const tabbed = `{\n\t"dependencies": {\n\t\t"a": "^1.0.0"\n\t}\n}`;
    const result = updatePackageJsonVersions(tabbed, [{ name: "a", version: "2.0.0" }]);
    expect(result.content).toBe(`{\n\t"dependencies": {\n\t\t"a": "^2.0.0"\n\t}\n}`);
  });
});

describe("checkManifestInvariants", () => {
  it("passes when only declared versions changed", () => {
    const edit = updatePackageJsonVersions(PKG, [{ name: "next", version: "16.0.1" }]);
    expect(checkManifestInvariants(PKG, edit.content, edit.applied)).toEqual({ ok: true, violations: [] });
  });

  it("fails on undeclared changes, removed keys, and wrong values", () => {
    const tampered = JSON.parse(PKG);
    tampered.scripts.dev = "rm -rf /";
    tampered.dependencies.react = "^19.0.0";
    delete tampered.dependencies.zod;
    tampered.dependencies.next = "^15.0.0";
    const result = checkManifestInvariants(PKG, JSON.stringify(tampered), [{ name: "next", to: "^16.0.1" }]);
    expect(result.ok).toBe(false);
    expect(result.violations).toEqual(
      expect.arrayContaining([
        `"scripts" changed`,
        "dependencies.react changed without a declared update",
        "dependencies.zod was removed",
        `dependencies.next is "^15.0.0", expected "^16.0.1"`,
      ])
    );
  });

  // Regression found by the property-based test: one package declared in both sections
  // with different constraints used to fail the invariant check.
  it("handles a package declared in both dependencies and devDependencies", () => {
    const both = `{"dependencies":{"y":"~0.0.0"},"devDependencies":{"y":"0.0.0"}}`;
    const edit = updatePackageJsonVersions(both, [{ name: "y", version: "0.0.1" }]);
    expect(JSON.parse(edit.content)).toEqual({ dependencies: { y: "~0.0.1" }, devDependencies: { y: "0.0.1" } });
    expect(checkManifestInvariants(both, edit.content, edit.applied).ok).toBe(true);
  });

  it("fails when the updated file is not valid JSON", () => {
    expect(checkManifestInvariants(PKG, "{", []).ok).toBe(false);
  });
});
