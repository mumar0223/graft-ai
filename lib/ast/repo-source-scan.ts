import {
  PARSER_VERSION,
  SCANNABLE_SOURCE,
  majorFromConstraint,
  scanSourceFile,
  summarizeScans,
  type RepoAstSummary,
  type SourceFileScan,
} from "@/lib/ast/source-scanner";

/** Bounds that keep one scan well inside a single serverless request. */
const MAX_FILES = 150;
const MAX_FILE_BYTES = 200_000;
const FETCH_CONCURRENCY = 10;
const FETCH_TIMEOUT_MS = 6000;

const SKIP_PATH = /(^|\/)(node_modules|dist|build|out|coverage|vendor|\.next|\.turbo)\//i;
const SKIP_FILE = /(\.d\.ts|\.min\.js|\.bundle\.js)$/i;

export interface RepoSourceScanResult extends RepoAstSummary {
  parserVersion: string;
  /** JS/TS files in the tree before the cap. */
  candidateFiles: number;
  /** Most files parsed in one sweep. */
  fileLimit: number;
  /** Selected files that could not be downloaded or were over the size limit. */
  unreadableFiles: number;
  /** Files not parsed: unreadable plus those beyond the file limit. */
  skippedFiles: number;
  /** Major version of each declared dependency, as used to gate rules. */
  dependencyMajors: Record<string, number>;
  durationMs: number;
}

/**
 * Raw text of one file on the default branch, or null when it is missing, too large,
 * or unreachable. The token is only sent to the GitHub API.
 */
export async function fetchRepoFileText(opts: {
  fullName: string;
  defaultBranch: string;
  githubAccessToken?: string | null;
  path: string;
}): Promise<string | null> {
  const headers: Record<string, string> = {
    "User-Agent": "graft-ast-archaeologist",
    Accept: "application/vnd.github.v3.raw",
  };
  if (opts.githubAccessToken) headers.Authorization = `Bearer ${opts.githubAccessToken}`;
  const encodedPath = opts.path.split("/").map(encodeURIComponent).join("/");
  const ref = encodeURIComponent(opts.defaultBranch || "main");
  try {
    const res = await fetch(`https://api.github.com/repos/${opts.fullName}/contents/${encodedPath}?ref=${ref}`, {
      headers,
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const text = await res.text();
    return text.length > MAX_FILE_BYTES ? null : text;
  } catch {
    return null;
  }
}

/** JS/TS source paths worth parsing, application code first. */
export function selectScannablePaths(paths: string[]): string[] {
  const candidates = paths.filter(
    (p) => SCANNABLE_SOURCE.test(p) && !SKIP_PATH.test(p) && !SKIP_FILE.test(p)
  );
  const rank = (p: string) => (/^(src\/|app\/|pages\/|lib\/|components\/)/.test(p) ? 0 : 1);
  return candidates.sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

/**
 * Downloads the repository's JS/TS files from GitHub (bounded) and parses each one
 * with the TypeScript compiler API. The token is only sent to GitHub.
 */
export async function scanRepositorySources(opts: {
  fullName: string;
  defaultBranch: string;
  githubAccessToken?: string | null;
  /** Repository paths from the git tree. */
  paths: string[];
  /** Root package.json text, used to gate version-specific rules. */
  packageJson?: string | null;
}): Promise<RepoSourceScanResult> {
  const startedAt = Date.now();
  const candidates = selectScannablePaths(opts.paths);
  const selected = candidates.slice(0, MAX_FILES);

  const dependencyMajors: Record<string, number> = {};
  if (opts.packageJson) {
    try {
      const pkg = JSON.parse(opts.packageJson) as Record<string, unknown>;
      for (const section of ["dependencies", "devDependencies", "peerDependencies"]) {
        const deps = pkg[section];
        if (!deps || typeof deps !== "object") continue;
        for (const [name, constraint] of Object.entries(deps as Record<string, unknown>)) {
          if (typeof constraint === "string") dependencyMajors[name] = majorFromConstraint(constraint);
        }
      }
    } catch {
      // Without versions, version-gated rules simply do not fire.
    }
  }


  const fetchSource = (path: string) =>
    fetchRepoFileText({
      fullName: opts.fullName,
      defaultBranch: opts.defaultBranch,
      githubAccessToken: opts.githubAccessToken,
      path,
    });

  const scans: SourceFileScan[] = [];
  let skipped = 0;
  for (let i = 0; i < selected.length; i += FETCH_CONCURRENCY) {
    const batch = selected.slice(i, i + FETCH_CONCURRENCY);
    const texts = await Promise.all(batch.map(fetchSource));
    batch.forEach((path, idx) => {
      const text = texts[idx];
      if (text === null) {
        skipped++;
        return;
      }
      scans.push(scanSourceFile(path, text, { dependencyMajors }));
    });
  }

  return {
    ...summarizeScans(scans),
    parserVersion: PARSER_VERSION,
    candidateFiles: candidates.length,
    fileLimit: MAX_FILES,
    unreadableFiles: skipped,
    skippedFiles: skipped + Math.max(0, candidates.length - selected.length),
    dependencyMajors,
    durationMs: Date.now() - startedAt,
  };
}
