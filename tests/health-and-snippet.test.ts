import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { computeHealthScore, explainHealthScore, type HealthSignals } from "@/lib/automation/health-score";
import { applyExactSnippetEdit, countParseErrors } from "@/lib/ast/snippet-edit";
import { updatePackageJsonVersions } from "@/lib/ast/manifest-edit";

const ZERO: HealthSignals = { codeFindings: 0, deprecatedPackages: 0, majorUpgrades: 0, minorPatchUpgrades: 0 };

describe("computeHealthScore", () => {
  it("is 100 with no problems and applies the documented weights", () => {
    expect(computeHealthScore(ZERO)).toBe(100);
    expect(computeHealthScore({ codeFindings: 2, deprecatedPackages: 1, majorUpgrades: 3, minorPatchUpgrades: 4 })).toBe(
      100 - 2 * 4 - 1 * 5 - 3 * 3 - 4 * 1
    );
  });

  it("clamps at 0 and ignores negative or non-finite counts", () => {
    expect(computeHealthScore({ ...ZERO, codeFindings: 1000 })).toBe(0);
    expect(computeHealthScore({ ...ZERO, majorUpgrades: -5, minorPatchUpgrades: Number.NaN })).toBe(100);
  });

  it("explains the score with the same numbers", () => {
    expect(explainHealthScore(ZERO)).toBe("100 (no problems found) = 100");
    expect(explainHealthScore({ ...ZERO, codeFindings: 2, majorUpgrades: 1 })).toBe("100 − 2 code finding×4 − 1 major×3 = 89");
  });

  const signalsArb = fc.record({
    codeFindings: fc.nat({ max: 60 }),
    deprecatedPackages: fc.nat({ max: 30 }),
    majorUpgrades: fc.nat({ max: 60 }),
    minorPatchUpgrades: fc.nat({ max: 200 }),
  });

  it("property: always an integer in 0–100, and the same counts give the same score", () => {
    fc.assert(
      fc.property(signalsArb, (s) => {
        const score = computeHealthScore(s);
        expect(Number.isInteger(score)).toBe(true);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100);
        expect(computeHealthScore({ ...s })).toBe(score);
      }),
      { numRuns: 300 }
    );
  });

  it("property: adding a problem never raises the score", () => {
    fc.assert(
      fc.property(signalsArb, fc.constantFrom<keyof HealthSignals>("codeFindings", "deprecatedPackages", "majorUpgrades", "minorPatchUpgrades"), (s, key) => {
        expect(computeHealthScore({ ...s, [key]: s[key] + 1 })).toBeLessThanOrEqual(computeHealthScore(s));
      }),
      { numRuns: 300 }
    );
  });
});

describe("applyExactSnippetEdit", () => {
  const src = `import ReactDOM from "react-dom";\nReactDOM.render(<App />, root);\n`;

  it("replaces a snippet that occurs exactly once", () => {
    const r = applyExactSnippetEdit("src/index.tsx", src, "ReactDOM.render(<App />, root);", "createRoot(root).render(<App />);");
    expect(r.ok && r.text).toBe(`import ReactDOM from "react-dom";\ncreateRoot(root).render(<App />);\n`);
  });

  it("refuses missing, ambiguous, and unchanged snippets", () => {
    expect(applyExactSnippetEdit("a.ts", "x(); x();", "x();", "y();")).toEqual({ ok: false, reason: "ambiguous" });
    expect(applyExactSnippetEdit("a.ts", "x();", "z();", "y();")).toEqual({ ok: false, reason: "not_found" });
    expect(applyExactSnippetEdit("a.ts", "x();", "x();", "x();")).toEqual({ ok: false, reason: "no_change" });
    expect(applyExactSnippetEdit("a.ts", "x();", null, "y();")).toEqual({ ok: false, reason: "no_change" });
  });

  it("refuses an edit that introduces a syntax error in JS/TS", () => {
    expect(applyExactSnippetEdit("a.ts", "const a = f(1);\n", "f(1)", "f(1")).toEqual({ ok: false, reason: "parse_error" });
    expect(countParseErrors("a.ts", "const a = f(1);")).toBe(0);
  });

  it("does not parse non-code files", () => {
    const r = applyExactSnippetEdit("requirements.txt", "flask==1.0\n", "flask==1.0", "flask==3.0");
    expect(r.ok && r.text).toBe("flask==3.0\n");
  });

  it("property: every character outside the edited span is unchanged", () => {
    const safe = fc.stringMatching(/^[a-z ]{0,30}$/);
    fc.assert(
      fc.property(safe, safe, fc.stringMatching(/^[A-Z]{3,8}$/), fc.stringMatching(/^[0-9]{1,6}$/), (before, after, original, proposed) => {
        const text = `${before}${original}${after}`;
        const r = applyExactSnippetEdit("notes.txt", text, original, proposed);
        expect(r.ok).toBe(true);
        if (r.ok) {
          expect(r.text.slice(0, r.start)).toBe(before);
          expect(r.text.slice(r.end)).toBe(after);
          expect(r.text.slice(r.start, r.end)).toBe(proposed);
        }
      }),
      { numRuns: 300 }
    );
  });
});

describe("updatePackageJsonVersions exact pin", () => {
  it("pins an exact version for security downgrades", () => {
    const edit = updatePackageJsonVersions(`{"dependencies":{"a":"^2.1.0"}}`, [{ name: "a", version: "2.0.4", exact: true }]);
    expect(JSON.parse(edit.content).dependencies.a).toBe("2.0.4");
  });
});
