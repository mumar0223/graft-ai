import { describe, expect, it } from "vitest";
import {
  majorFromConstraint,
  scanSourceFile,
  summarizeScans,
  toPackageName,
} from "@/lib/ast/source-scanner";
import { selectScannablePaths } from "@/lib/ast/repo-source-scan";

const REACT_18 = { dependencyMajors: { "react-dom": 18, react: 18 } };

describe("toPackageName", () => {
  it("normalizes bare, deep, and scoped specifiers", () => {
    expect(toPackageName("react")).toBe("react");
    expect(toPackageName("react-dom/client")).toBe("react-dom");
    expect(toPackageName("@prisma/client")).toBe("@prisma/client");
    expect(toPackageName("@scope/pkg/deep/path")).toBe("@scope/pkg");
  });

  // Regression from the fast-check idempotence property (seed 176722561):
  // "a /b" used to return "a ", which then normalized again to "a".
  it("rejects specifiers containing whitespace", () => {
    for (const spec of ["a /b", "react dom", "@scope /pkg", "pkg\tname"]) {
      expect(toPackageName(spec)).toBeNull();
    }
  });

  it("ignores relative paths, built-ins, URLs, and subpath imports", () => {
    for (const spec of ["./a", "../b", "/abs", "node:fs", "https://x.dev/m.js", "#internal", "@", "@scope", ""]) {
      expect(toPackageName(spec)).toBeNull();
    }
  });
});

describe("majorFromConstraint", () => {
  it("reads the major version from common constraints", () => {
    expect(majorFromConstraint("^18.2.0")).toBe(18);
    expect(majorFromConstraint("~5.1")).toBe(5);
    expect(majorFromConstraint(">=16")).toBe(16);
    expect(majorFromConstraint("latest")).toBe(0);
  });
});

describe("scanSourceFile: imports", () => {
  it("collects import, re-export, require, and dynamic import packages", () => {
    const text = [
      `import React from "react";`,
      `import { z } from "zod";`,
      `import "./local.css";`,
      `export { a } from "lodash/fp";`,
      `const fs = require("node:fs");`,
      `const ax = require("axios");`,
      `async function load() { return import("@tanstack/react-query"); }`,
    ].join("\n");
    const scan = scanSourceFile("src/a.ts", text, { dependencyMajors: {} });
    expect(scan.packages).toEqual(["@tanstack/react-query", "axios", "lodash", "react", "zod"]);
  });
});

describe("scanSourceFile: react/dom-render", () => {
  it("flags ReactDOM.render through a default import on React 18+", () => {
    const text = `import ReactDOM from "react-dom";\nReactDOM.render(<App />, document.getElementById("root"));`;
    const scan = scanSourceFile("src/index.tsx", text, REACT_18);
    expect(scan.hits).toHaveLength(1);
    expect(scan.hits[0]).toMatchObject({ ruleId: "react/dom-render", line: 2 });
    expect(scan.hits[0].snippet).toContain("ReactDOM.render(");
  });

  it("flags a namespace import and a named render import", () => {
    const ns = scanSourceFile("a.jsx", `import * as RD from "react-dom";\nRD.render(el, root);`, REACT_18);
    const named = scanSourceFile("b.jsx", `import { render as r } from "react-dom";\nr(el, root);`, REACT_18);
    expect(ns.hits.map((h) => h.ruleId)).toEqual(["react/dom-render"]);
    expect(named.hits.map((h) => h.ruleId)).toEqual(["react/dom-render"]);
  });

  it("does not flag React 17 projects or createRoot().render()", () => {
    const legacy = scanSourceFile(
      "a.jsx",
      `import ReactDOM from "react-dom";\nReactDOM.render(el, root);`,
      { dependencyMajors: { "react-dom": 17 } }
    );
    const modern = scanSourceFile(
      "b.tsx",
      `import { createRoot } from "react-dom/client";\ncreateRoot(root).render(<App />);`,
      REACT_18
    );
    expect(legacy.hits).toHaveLength(0);
    expect(modern.hits).toHaveLength(0);
  });

  it("does not flag an unrelated object with a render method", () => {
    const scan = scanSourceFile("a.ts", `const view = { render() {} };\nview.render();`, REACT_18);
    expect(scan.hits).toHaveLength(0);
  });
});

describe("scanSourceFile: next/router-in-app-dir", () => {
  it("flags next/router only inside the App Router", () => {
    const text = `import { useRouter } from "next/router";`;
    expect(scanSourceFile("app/page.tsx", text, { dependencyMajors: {} }).hits).toHaveLength(1);
    expect(scanSourceFile("src/app/x/page.tsx", text, { dependencyMajors: {} }).hits).toHaveLength(1);
    expect(scanSourceFile("pages/index.tsx", text, { dependencyMajors: {} }).hits).toHaveLength(0);
  });

  it("does not flag next/navigation", () => {
    const scan = scanSourceFile("app/page.tsx", `import { useRouter } from "next/navigation";`, {
      dependencyMajors: {},
    });
    expect(scan.hits).toHaveLength(0);
  });
});

describe("scanSourceFile: node/new-buffer", () => {
  it("flags new Buffer() but not Buffer.from()", () => {
    const scan = scanSourceFile("lib/a.js", `const a = new Buffer(10);\nconst b = Buffer.from("x");`, {
      dependencyMajors: {},
    });
    expect(scan.hits.map((h) => [h.ruleId, h.line])).toEqual([["node/new-buffer", 1]]);
  });

  it("ignores the text inside strings and comments", () => {
    const scan = scanSourceFile("lib/a.ts", `// new Buffer(1)\nconst s = "new Buffer(2)";`, {
      dependencyMajors: {},
    });
    expect(scan.hits).toHaveLength(0);
  });
});

describe("summarizeScans", () => {
  it("groups importers by package and tags hits with their file", () => {
    const a = scanSourceFile("a.ts", `import "react";\nnew Buffer(1);`, { dependencyMajors: {} });
    const b = scanSourceFile("b.ts", `import "react";`, { dependencyMajors: {} });
    const summary = summarizeScans([a, b]);
    expect(summary.parsedFiles).toBe(2);
    expect(summary.importersByPackage.react).toEqual(["a.ts", "b.ts"]);
    expect(summary.hits).toEqual([expect.objectContaining({ path: "a.ts", ruleId: "node/new-buffer" })]);
  });
});

describe("selectScannablePaths", () => {
  it("keeps JS/TS source, drops build output, type declarations, and bundles", () => {
    const picked = selectScannablePaths([
      "README.md",
      "src/index.ts",
      "dist/index.js",
      "node_modules/x/index.js",
      "types/global.d.ts",
      "public/vendor.min.js",
      "scripts/build.mjs",
      "app/page.tsx",
    ]);
    expect(picked).toEqual(["app/page.tsx", "src/index.ts", "scripts/build.mjs"]);
  });
});
