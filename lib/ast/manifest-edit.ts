/**
 * Structural package.json edits: parse, change only the targeted version values,
 * and write back with the file's own indentation and trailing newline. No text
 * search-and-replace is used.
 */

export interface VersionUpdate {
  name: string;
  /** Target version without a range operator, e.g. "19.0.1". */
  version: string;
  /** Pin the exact version instead of keeping the original ^/~ (used for security downgrades). */
  exact?: boolean;
}

export interface ManifestEditResult {
  content: string;
  /** Packages whose version was changed, per dependency section. */
  applied: Array<{ name: string; from: string; to: string; section: DependencySection }>;
  /** Packages left alone, with the reason. */
  skipped: Array<{ name: string; reason: string }>;
}

const DEPENDENCY_SECTIONS = ["dependencies", "devDependencies"] as const;
export type DependencySection = (typeof DEPENDENCY_SECTIONS)[number];

/**
 * The new constraint that keeps the original range style: "^1.2.3" -> "^2.0.0",
 * "~1.2.3" -> "~2.0.0", "1.2.3" -> "2.0.0". Returns null for constraints that are not a
 * plain version (ranges, tags, URLs, workspace/file/git references), which are not safe
 * to rewrite automatically.
 */
export function nextVersionSpec(constraint: string, version: string, exact = false): string | null {
  const target = version.trim().replace(/^[v=]+/, "");
  if (!/^\d+\.\d+\.\d+(-[0-9A-Za-z.-]+)?$/.test(target)) return null;
  const match = /^([\^~]?)v?\d+(\.\d+){0,2}(-[0-9A-Za-z.-]+)?$/.exec(constraint.trim());
  if (!match) return null;
  return exact ? target : `${match[1]}${target}`;
}

export interface ManifestInvariantResult {
  ok: boolean;
  violations: string[];
}

function sameJson(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Checks that an edited package.json differs from the original only in the declared
 * version updates: both files parse, every other key is identical, and each updated
 * dependency holds exactly its new constraint.
 */
export function checkManifestInvariants(
  original: string,
  updated: string,
  applied: Array<{ name: string; to: string; section?: DependencySection }>
): ManifestInvariantResult {
  let before: unknown;
  let after: unknown;
  try {
    before = JSON.parse(original);
  } catch {
    return { ok: false, violations: ["original package.json is not valid JSON"] };
  }
  try {
    after = JSON.parse(updated);
  } catch {
    return { ok: false, violations: ["updated package.json is not valid JSON"] };
  }
  if (!isRecord(before) || !isRecord(after)) {
    return { ok: false, violations: ["package.json is not an object"] };
  }

  const violations: string[] = [];
  // A package can be declared in both sections with different constraints, so the
  // expected value is keyed by section when the update records one.
  const expected = new Map<string, string>();
  for (const a of applied) expected.set(`${a.section ?? "*"}:${a.name}`, a.to);
  const expectedFor = (section: string, dep: string) =>
    expected.get(`${section}:${dep}`) ?? expected.get(`*:${dep}`);
  const topKeys = new Set([...Object.keys(before), ...Object.keys(after)]);

  for (const key of topKeys) {
    const isDepSection = (DEPENDENCY_SECTIONS as readonly string[]).includes(key);
    if (!isDepSection) {
      if (!sameJson(before[key], after[key])) violations.push(`"${key}" changed`);
      continue;
    }
    const b = isRecord(before[key]) ? before[key] : {};
    const a = isRecord(after[key]) ? after[key] : {};
    for (const dep of new Set([...Object.keys(b), ...Object.keys(a)])) {
      if (!(dep in b)) violations.push(`${key}.${dep} was added`);
      else if (!(dep in a)) violations.push(`${key}.${dep} was removed`);
      else if (b[dep] !== a[dep]) {
        const want = expectedFor(key, dep);
        if (want === undefined) violations.push(`${key}.${dep} changed without a declared update`);
        else if (a[dep] !== want) violations.push(`${key}.${dep} is "${String(a[dep])}", expected "${want}"`);
      }
    }
  }

  return { ok: violations.length === 0, violations };
}

function detectIndent(content: string): string | number {
  const match = /^[\t ]+(?=")/m.exec(content);
  if (!match) return 2;
  return match[0].includes("\t") ? "\t" : match[0].length;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Applies version updates to package.json text. Invalid JSON is returned unchanged
 * with every update skipped. Applying the same updates twice gives the same result.
 */
export function updatePackageJsonVersions(content: string, updates: VersionUpdate[]): ManifestEditResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { content, applied: [], skipped: updates.map((u) => ({ name: u.name, reason: "invalid JSON" })) };
  }
  if (!isRecord(parsed)) {
    return { content, applied: [], skipped: updates.map((u) => ({ name: u.name, reason: "not an object" })) };
  }

  const applied: ManifestEditResult["applied"] = [];
  const skipped: ManifestEditResult["skipped"] = [];

  for (const update of updates) {
    let found = false;
    let changed = false;
    for (const section of DEPENDENCY_SECTIONS) {
      const deps = parsed[section];
      if (!isRecord(deps) || typeof deps[update.name] !== "string") continue;
      found = true;
      const current = deps[update.name] as string;
      const next = nextVersionSpec(current, update.version, update.exact === true);
      if (!next) {
        skipped.push({ name: update.name, reason: `constraint "${current}" is not a plain version` });
        continue;
      }
      if (next !== current) {
        deps[update.name] = next;
        applied.push({ name: update.name, from: current, to: next, section });
        changed = true;
      }
    }
    if (!found) skipped.push({ name: update.name, reason: "not declared in dependencies or devDependencies" });
    else if (!changed && !skipped.some((s) => s.name === update.name)) {
      skipped.push({ name: update.name, reason: "already at target" });
    }
  }

  if (applied.length === 0) return { content, applied, skipped };

  const trailingNewline = content.endsWith("\n") ? "\n" : "";
  return {
    content: `${JSON.stringify(parsed, null, detectIndent(content))}${trailingNewline}`,
    applied,
    skipped,
  };
}
