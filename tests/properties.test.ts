/**
 * Property-based tests (fast-check). Each property runs against hundreds of
 * generated inputs instead of a few hand-picked examples.
 */
import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { scanSourceFile, toPackageName } from "@/lib/ast/source-scanner";
import { checkManifestInvariants, updatePackageJsonVersions } from "@/lib/ast/manifest-edit";
import { formatRunAge } from "@/lib/automation/last-run";
import { computeNextScanAt, type RepositoryScheduleFields } from "@/lib/automation/schedule";

const pkgName = fc.stringMatching(/^[a-z][a-z0-9-]{0,12}$/);
const semver = fc
  .tuple(fc.nat({ max: 40 }), fc.nat({ max: 40 }), fc.nat({ max: 40 }))
  .map(([a, b, c]) => `${a}.${b}.${c}`);
const operator = fc.constantFrom("", "^", "~");

/** A package.json with random dependencies, indentation, and unrelated fields. */
const manifestArb = fc
  .record({
    deps: fc.dictionary(pkgName, fc.tuple(operator, semver), { maxKeys: 8 }),
    devDeps: fc.dictionary(pkgName, fc.tuple(operator, semver), { maxKeys: 4 }),
    indent: fc.constantFrom(2, 4, "\t"),
    scripts: fc.dictionary(pkgName, fc.string({ maxLength: 20 }), { maxKeys: 3 }),
  })
  .map(({ deps, devDeps, indent, scripts }) => {
    const toSpecs = (d: Record<string, [string, string]>) =>
      Object.fromEntries(Object.entries(d).map(([k, [op, v]]) => [k, `${op}${v}`]));
    const json = { name: "fixture", scripts, dependencies: toSpecs(deps), devDependencies: toSpecs(devDeps) };
    return { text: `${JSON.stringify(json, null, indent)}\n`, names: [...Object.keys(deps), ...Object.keys(devDeps)] };
  });

describe("manifest codemod properties", () => {
  it("always produces valid JSON that passes the invariant check", () => {
    fc.assert(
      fc.property(manifestArb, fc.array(semver, { minLength: 1, maxLength: 8 }), ({ text, names }, versions) => {
        const updates = names.slice(0, versions.length).map((name, i) => ({ name, version: versions[i] }));
        const result = updatePackageJsonVersions(text, updates);
        expect(() => JSON.parse(result.content)).not.toThrow();
        expect(checkManifestInvariants(text, result.content, result.applied).ok).toBe(true);
      }),
      { numRuns: 300 }
    );
  });

  it("is idempotent: applying the same updates twice equals applying them once", () => {
    fc.assert(
      fc.property(manifestArb, fc.array(semver, { minLength: 1, maxLength: 8 }), ({ text, names }, versions) => {
        const updates = names.slice(0, versions.length).map((name, i) => ({ name, version: versions[i] }));
        const once = updatePackageJsonVersions(text, updates).content;
        const twice = updatePackageJsonVersions(once, updates).content;
        expect(twice).toBe(once);
      }),
      { numRuns: 300 }
    );
  });

  it("never touches a package that was not asked for", () => {
    fc.assert(
      fc.property(manifestArb, semver, ({ text, names }, version) => {
        fc.pre(names.length >= 2);
        const [target, ...others] = names;
        const before = JSON.parse(text);
        const after = JSON.parse(updatePackageJsonVersions(text, [{ name: target, version }]).content);
        for (const name of others) {
          if (name === target) continue;
          for (const section of ["dependencies", "devDependencies"] as const) {
            expect(after[section][name]).toBe(before[section][name]);
          }
        }
      }),
      { numRuns: 300 }
    );
  });
});

describe("AST scanner properties", () => {
  it("never throws and reports lines inside the file, for any input text", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 400 }), fc.constantFrom("a.ts", "b.tsx", "c.js", "app/d.jsx"), (text, path) => {
        const scan = scanSourceFile(path, text, { dependencyMajors: { "react-dom": 18 } });
        const lineCount = text.split("\n").length;
        for (const hit of scan.hits) {
          expect(hit.line).toBeGreaterThanOrEqual(1);
          expect(hit.line).toBeLessThanOrEqual(lineCount);
        }
      }),
      { numRuns: 300 }
    );
  });

  it("finds every generated import, and nothing else", () => {
    fc.assert(
      fc.property(fc.uniqueArray(pkgName, { maxLength: 6 }), (names) => {
        const text = names.map((n, i) => `import x${i} from "${n}/sub";`).join("\n");
        const scan = scanSourceFile("src/x.ts", text, { dependencyMajors: {} });
        expect(scan.packages).toEqual([...names].sort());
      }),
      { numRuns: 200 }
    );
  });

  it("toPackageName is idempotent", () => {
    fc.assert(
      fc.property(fc.string({ maxLength: 40 }), (spec) => {
        const once = toPackageName(spec);
        if (once !== null) expect(toPackageName(once)).toBe(once);
      }),
      { numRuns: 300 }
    );
  });
});

describe("time properties", () => {
  it("formatRunAge never shows a smaller age as the clock moves forward", () => {
    const rank = (label: string): number => {
      if (label === "just now") return 0;
      const m = /^(\d+)(m|h|d|mo|y) ago$/.exec(label);
      if (!m) throw new Error(`unexpected label ${label}`);
      const unit = { m: 60, h: 3600, d: 86_400, mo: 2_592_000, y: 31_104_000 }[m[2] as "m" | "h" | "d" | "mo" | "y"];
      return Number(m[1]) * unit;
    };
    fc.assert(
      fc.property(fc.nat({ max: 10 ** 11 }), fc.nat({ max: 10 ** 10 }), (elapsed, extra) => {
        const start = new Date(Date.UTC(2026, 0, 1)).toISOString();
        const base = Date.UTC(2026, 0, 1);
        expect(rank(formatRunAge(start, base + elapsed + extra))).toBeGreaterThanOrEqual(
          rank(formatRunAge(start, base + elapsed))
        );
      }),
      { numRuns: 300 }
    );
  });

  it("computeNextScanAt daily runs are in the future, within 24h + 30s, at the chosen local time", () => {
    fc.assert(
      fc.property(
        fc.integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2030, 0, 1) }),
        fc.integer({ min: -840, max: 720 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 0, max: 59 }),
        fc.constantFrom("AM", "PM"),
        (nowMs, offset, hour, minute, amPm) => {
          const fields: RepositoryScheduleFields = {
            scanFrequency: "nightly",
            scanHour: hour,
            scanMinute: minute,
            scanSecond: 0,
            scanAmPm: amPm,
            scanDayOfWeek: null,
            scanDayOfMonth: null,
          };
          const next = computeNextScanAt(fields, { utcOffsetMinutes: offset, now: new Date(nowMs) });
          expect(next).not.toBeNull();
          const at = next!.getTime();
          expect(at).toBeGreaterThan(nowMs);
          expect(at - nowMs).toBeLessThanOrEqual(24 * 3_600_000 + 30_000);
          const local = new Date(at - offset * 60_000);
          const expectedHour = (hour % 12) + (amPm === "PM" ? 12 : 0);
          expect(local.getUTCHours()).toBe(expectedHour);
          expect(local.getUTCMinutes()).toBe(minute);
        }
      ),
      { numRuns: 300 }
    );
  });
});
