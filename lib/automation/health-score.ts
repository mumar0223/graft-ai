/**
 * Deterministic repository health score (0–100) computed only from counted scan
 * results. The same counts always give the same score; Gemini never sets it.
 *
 * Each problem subtracts a fixed weight from 100:
 *   - code finding (deprecated-API rule hit)   4
 *   - deprecated or yanked package             5
 *   - major-version upgrade available          3
 *   - minor or patch upgrade available         1
 * The result is clamped to 0–100 and rounded.
 */

export interface HealthSignals {
  codeFindings: number;
  deprecatedPackages: number;
  majorUpgrades: number;
  minorPatchUpgrades: number;
}

export const HEALTH_WEIGHTS = {
  codeFindings: 4,
  deprecatedPackages: 5,
  majorUpgrades: 3,
  minorPatchUpgrades: 1,
} as const satisfies Record<keyof HealthSignals, number>;

function count(n: number): number {
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export function computeHealthScore(signals: HealthSignals): number {
  const penalty =
    count(signals.codeFindings) * HEALTH_WEIGHTS.codeFindings +
    count(signals.deprecatedPackages) * HEALTH_WEIGHTS.deprecatedPackages +
    count(signals.majorUpgrades) * HEALTH_WEIGHTS.majorUpgrades +
    count(signals.minorPatchUpgrades) * HEALTH_WEIGHTS.minorPatchUpgrades;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

/** One line explaining the score, e.g. "100 − 2 code findings×4 − 3 major×3 = 82". */
export function explainHealthScore(signals: HealthSignals): string {
  const parts: string[] = [];
  const add = (n: number, label: string, weight: number) => {
    const c = count(n);
    if (c > 0) parts.push(`${c} ${label}×${weight}`);
  };
  add(signals.codeFindings, "code finding", HEALTH_WEIGHTS.codeFindings);
  add(signals.deprecatedPackages, "deprecated pkg", HEALTH_WEIGHTS.deprecatedPackages);
  add(signals.majorUpgrades, "major", HEALTH_WEIGHTS.majorUpgrades);
  add(signals.minorPatchUpgrades, "minor/patch", HEALTH_WEIGHTS.minorPatchUpgrades);
  const score = computeHealthScore(signals);
  return parts.length === 0 ? `100 (no problems found) = ${score}` : `100 − ${parts.join(" − ")} = ${score}`;
}
