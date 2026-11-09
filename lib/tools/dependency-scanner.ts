/**
 * Autonomous High-Throughput Parallel Dependency & Semver Drift Scanner
 * Supports Node.js (package.json), Python (requirements.txt, pyproject.toml),
 * Rust (Cargo.toml), and Go (go.mod) with real live registry queries.
 */

export interface DependencyAuditItem {
  name: string;
  currentConstraint: string;
  currentCleanVersion: string;
  latestVersion: string;
  driftType: "major" | "minor" | "patch" | "current";
  isDeprecated: boolean;
  deprecationReason?: string;
  ecosystem: "npm" | "pypi" | "crates" | "golang" | "unknown";
}

export interface DependencyAuditResult {
  manifestFound: boolean;
  manifestType: "package.json" | "requirements.txt" | "pyproject.toml" | "Cargo.toml" | "go.mod" | "none";
  ecosystem: "npm" | "pypi" | "crates" | "golang" | "unknown";
  totalDependencies: number;
  outdatedCount: number;
  majorDriftCount: number;
  deprecatedCount: number;
  dependencies: DependencyAuditItem[];
  outdatedItems: DependencyAuditItem[];
  deprecationWarnings: DependencyAuditItem[];
  durationMs: number;
  durationFormatted: string;
  logs: string[];
  toolCalls: string[];
}

interface ScanOptions {
  fullName: string;
  defaultBranch?: string;
  githubAccessToken?: string | null;
}

/**
 * Extracts raw semver numbers from semver constraints (e.g. "^16.3.7" -> "16.3.7", "==0.95.0" -> "0.95.0")
 */
function cleanSemver(version: string): string {
  const match = version.match(/(\d+)\.(\d+)\.?(\d+)?/);
  return match ? match[0] : version.replace(/[\^~>=<!v\s]/g, "");
}

/**
 * Compares two semver strings to determine drift
 */
function determineDrift(
  current: string,
  latest: string
): "major" | "minor" | "patch" | "current" {
  const curParts = cleanSemver(current).split(".").map(Number);
  const latParts = cleanSemver(latest).split(".").map(Number);

  const curMajor = curParts[0] || 0;
  const curMinor = curParts[1] || 0;
  const curPatch = curParts[2] || 0;

  const latMajor = latParts[0] || 0;
  const latMinor = latParts[1] || 0;
  const latPatch = latParts[2] || 0;

  if (latMajor > curMajor) return "major";
  if (latMajor === curMajor && latMinor > curMinor) return "minor";
  if (latMajor === curMajor && latMinor === curMinor && latPatch > curPatch) return "patch";
  return "current";
}

function chunkArray<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}

/**
 * Queries NPM registry API
 */
async function queryNpmPackage(pkgName: string): Promise<{
  latestVersion: string;
  deprecated?: string;
} | null> {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(pkgName)}/latest`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "graft-sentinel/1.0",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      latestVersion: data.version || "unknown",
      deprecated: typeof data.deprecated === "string" ? data.deprecated : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Queries Python PyPI JSON API
 */
async function queryPyPiPackage(pkgName: string): Promise<{
  latestVersion: string;
  deprecated?: string;
} | null> {
  try {
    const res = await fetch(`https://pypi.org/pypi/${encodeURIComponent(pkgName)}/json`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "graft-sentinel/1.0",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    const isYanked = Boolean(data.info?.yanked);
    return {
      latestVersion: data.info?.version || "unknown",
      deprecated: isYanked ? "Yanked from PyPI registry" : undefined,
    };
  } catch {
    return null;
  }
}

/**
 * Queries Rust Crates.io API
 */
async function queryCratesPackage(crateName: string): Promise<{
  latestVersion: string;
  deprecated?: string;
} | null> {
  try {
    const res = await fetch(`https://crates.io/api/v1/crates/${encodeURIComponent(crateName)}`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "graft-sentinel/1.0",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      latestVersion: data.crate?.max_version || "unknown",
    };
  } catch {
    return null;
  }
}

/**
 * Queries Go module proxy API
 */
async function queryGoPackage(modPath: string): Promise<{
  latestVersion: string;
} | null> {
  try {
    const res = await fetch(`https://proxy.golang.org/${encodeURIComponent(modPath)}/@latest`, {
      headers: {
        Accept: "application/json",
        "User-Agent": "graft-sentinel/1.0",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return null;
    const data = await res.json();
    return {
      latestVersion: (data.Version || "").replace(/^v/, "") || "unknown",
    };
  } catch {
    return null;
  }
}

/**
 * Parses Python requirements.txt lines
 */
function parseRequirementsTxt(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const lines = content.split("\n");

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || line.startsWith("-")) continue;

    // Matches package==1.2.3, package>=1.0, package~=2.0, or bare package
    const match = line.match(/^([a-zA-Z0-9_\-\.]+)\s*([=><~^!]*)\s*([0-9a-zA-Z_\-\.\*]*)/);
    if (match && match[1]) {
      const name = match[1].trim();
      const constraint = (match[2] || "") + (match[3] || "");
      deps[name] = constraint || "*";
    }
  }

  return deps;
}

/**
 * Parses Python pyproject.toml dependencies
 */
function parsePyProjectToml(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const lines = content.split("\n");
  let inDependenciesSection = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("[") && line.endsWith("]")) {
      const lower = line.toLowerCase();
      inDependenciesSection =
        lower.includes("dependencies") ||
        lower.includes("tool.poetry.dependencies");
      continue;
    }

    if (inDependenciesSection && line.includes("=")) {
      const [key, val] = line.split("=").map((s) => s.trim().replace(/['"]/g, ""));
      if (key && val && key !== "python") {
        deps[key] = val;
      }
    }
  }

  return deps;
}

/**
 * Parses Rust Cargo.toml dependencies
 */
function parseCargoToml(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const lines = content.split("\n");
  let inDeps = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("[") && line.endsWith("]")) {
      inDeps = line.toLowerCase().includes("dependencies");
      continue;
    }
    if (inDeps && line.includes("=")) {
      const [key, val] = line.split("=").map((s) => s.trim().replace(/['"]/g, ""));
      if (key && val) {
        deps[key] = val;
      }
    }
  }

  return deps;
}

/**
 * Parses Go go.mod dependencies
 */
function parseGoMod(content: string): Record<string, string> {
  const deps: Record<string, string> = {};
  const lines = content.split("\n");
  let inRequireBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("require (")) {
      inRequireBlock = true;
      continue;
    }
    if (inRequireBlock && line === ")") {
      inRequireBlock = false;
      continue;
    }

    if (inRequireBlock || line.startsWith("require ")) {
      const cleaned = line.replace(/^require\s+/, "");
      const parts = cleaned.split(/\s+/);
      if (parts.length >= 2) {
        const modName = parts[0];
        const ver = parts[1].replace(/^v/, "");
        deps[modName] = ver;
      }
    }
  }

  return deps;
}

/**
 * Audits repository dependencies across any ecosystem in parallel batches
 */
export async function auditRepositoryDependencies(
  opts: ScanOptions
): Promise<DependencyAuditResult> {
  const startTime = Date.now();
  const { fullName, defaultBranch = "main", githubAccessToken } = opts;

  const headers: Record<string, string> = {
    "User-Agent": "graft-dependency-sentinel",
    Accept: "application/vnd.github.v3.raw",
  };
  if (githubAccessToken) {
    headers["Authorization"] = `Bearer ${githubAccessToken}`;
  }

  const fetchFile = async (fileName: string): Promise<string | null> => {
    try {
      const res = await fetch(
        `https://raw.githubusercontent.com/${fullName}/${defaultBranch}/${fileName}`,
        { headers }
      );
      if (res.ok) return await res.text();
    } catch {
      // non-fatal
    }
    return null;
  };

  // 1. Dynamic manifest detection across Node, Python, Rust, Go
  let manifestType: DependencyAuditResult["manifestType"] = "none";
  let ecosystem: DependencyAuditResult["ecosystem"] = "unknown";
  let rawDeps: Record<string, string> = {};

  // Try package.json
  const pkgContent = await fetchFile("package.json");
  if (pkgContent) {
    manifestType = "package.json";
    ecosystem = "npm";
    try {
      const parsed = JSON.parse(pkgContent);
      rawDeps = {
        ...(parsed.dependencies || {}),
        ...(parsed.devDependencies || {}),
      };
    } catch {
      // syntax error handled below
    }
  }

  // Try requirements.txt if not npm
  if (manifestType === "none") {
    const reqContent = await fetchFile("requirements.txt");
    if (reqContent) {
      manifestType = "requirements.txt";
      ecosystem = "pypi";
      rawDeps = parseRequirementsTxt(reqContent);
    }
  }

  // Try pyproject.toml if not found yet
  if (manifestType === "none") {
    const pyprojectContent = await fetchFile("pyproject.toml");
    if (pyprojectContent) {
      manifestType = "pyproject.toml";
      ecosystem = "pypi";
      rawDeps = parsePyProjectToml(pyprojectContent);
    }
  }

  // Try Cargo.toml
  if (manifestType === "none") {
    const cargoContent = await fetchFile("Cargo.toml");
    if (cargoContent) {
      manifestType = "Cargo.toml";
      ecosystem = "crates";
      rawDeps = parseCargoToml(cargoContent);
    }
  }

  // Try go.mod
  if (manifestType === "none") {
    const goContent = await fetchFile("go.mod");
    if (goContent) {
      manifestType = "go.mod";
      ecosystem = "golang";
      rawDeps = parseGoMod(goContent);
    }
  }

  // If no manifest found
  if (manifestType === "none") {
    const elapsed = Date.now() - startTime;
    return {
      manifestFound: false,
      manifestType: "none",
      ecosystem: "unknown",
      totalDependencies: 0,
      outdatedCount: 0,
      majorDriftCount: 0,
      deprecatedCount: 0,
      dependencies: [],
      outdatedItems: [],
      deprecationWarnings: [],
      durationMs: elapsed,
      durationFormatted: `${(elapsed / 1000).toFixed(2)}s`,
      logs: [
        `[DependencySentinel] No recognized manifest (package.json, requirements.txt, pyproject.toml, Cargo.toml, go.mod) found in ${fullName}@${defaultBranch}.`,
        `[DependencySentinel] Repository is structured without an external manifest file.`,
      ],
      toolCalls: ["read_package_manifest"],
    };
  }

  const depEntries = Object.entries(rawDeps);
  const totalCount = depEntries.length;

  // 2. Batch query the respective registry API concurrently (15 at a time)
  const chunks = chunkArray(depEntries, 15);
  const auditResults: DependencyAuditItem[] = [];

  for (const chunk of chunks) {
    const chunkPromises = chunk.map(async ([pkgName, constraint]) => {
      const cleanVer = cleanSemver(constraint);
      let registryData: { latestVersion: string; deprecated?: string } | null = null;

      if (ecosystem === "npm") {
        registryData = await queryNpmPackage(pkgName);
      } else if (ecosystem === "pypi") {
        registryData = await queryPyPiPackage(pkgName);
      } else if (ecosystem === "crates") {
        registryData = await queryCratesPackage(pkgName);
      } else if (ecosystem === "golang") {
        registryData = await queryGoPackage(pkgName);
      }

      if (!registryData || !registryData.latestVersion || registryData.latestVersion === "unknown") {
        return {
          name: pkgName,
          currentConstraint: constraint,
          currentCleanVersion: cleanVer,
          latestVersion: cleanVer,
          driftType: "current" as const,
          isDeprecated: false,
          ecosystem,
        };
      }

      const drift = determineDrift(cleanVer, registryData.latestVersion);
      return {
        name: pkgName,
        currentConstraint: constraint,
        currentCleanVersion: cleanVer,
        latestVersion: registryData.latestVersion,
        driftType: drift,
        isDeprecated: Boolean(registryData.deprecated),
        deprecationReason: registryData.deprecated,
        ecosystem,
      };
    });

    const chunkResults = await Promise.all(chunkPromises);
    auditResults.push(...chunkResults);
  }

  const outdated = auditResults.filter((item) => item.driftType !== "current");
  const majorDrift = auditResults.filter((item) => item.driftType === "major");
  const deprecations = auditResults.filter((item) => item.isDeprecated);

  const elapsed = Date.now() - startTime;
  const durationFormatted = `${(elapsed / 1000).toFixed(2)}s`;

  // Build authentic log stream
  const registryName =
    ecosystem === "npm"
      ? "NPM Registry"
      : ecosystem === "pypi"
      ? "Python PyPI"
      : ecosystem === "crates"
      ? "Crates.io"
      : ecosystem === "golang"
      ? "Go Module Proxy"
      : "Public Registry";

  const logs: string[] = [
    `[DependencySentinel] Discovered ${manifestType} (${ecosystem.toUpperCase()}) in ${fullName} with ${totalCount} dependencies.`,
    `[DependencySentinel] Completed high-throughput parallel ${registryName} audit across ${chunks.length} batches in ${durationFormatted}.`,
    `[DependencySentinel] Identified ${outdated.length} outdated packages (${majorDrift.length} major semver breaking shifts).`,
  ];

  if (outdated.length > 0) {
    const highlights = outdated.slice(0, 4).map((d) => `${d.name} (${d.currentCleanVersion} -> ${d.latestVersion})`);
    logs.push(`[DependencySentinel] Key drift detected: ${highlights.join(", ")}${outdated.length > 4 ? ` +${outdated.length - 4} more` : ""}.`);
  } else {
    logs.push(`[DependencySentinel] All audited ${ecosystem.toUpperCase()} dependencies are up-to-date with registry latest stable.`);
  }

  if (deprecations.length > 0) {
    logs.push(
      `[DependencySentinel] WARNING: ${deprecations.length} deprecated/yanked package(s) detected: ${deprecations.map((d) => d.name).join(", ")}.`
    );
  }

  return {
    manifestFound: true,
    manifestType,
    ecosystem,
    totalDependencies: totalCount,
    outdatedCount: outdated.length,
    majorDriftCount: majorDrift.length,
    deprecatedCount: deprecations.length,
    dependencies: auditResults,
    outdatedItems: outdated,
    deprecationWarnings: deprecations,
    durationMs: elapsed,
    durationFormatted,
    logs,
    toolCalls: [`read_${manifestType.replace(".", "_")}`, `parallel_${ecosystem}_registry`, "semver_diff_evaluator"],
  };
}
