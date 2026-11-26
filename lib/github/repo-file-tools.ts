import { prisma } from "@/lib/prisma";
import { normalizeInspectedFiles } from "@/lib/ai/tab-streamer";

const FULL_FILE_LINE_THRESHOLD = 450;
const DEFAULT_LARGE_PREVIEW_LINES = 250;
const MAX_RANGE_LINES = 350;
const MAX_LINE_CHAR_LENGTH = 500;
const MAX_SUBAGENT_CONTEXT_FILES = 10;

export interface ResolvedFindingItem {
  filePath: string;
  lineNumber: number;
  symbolName: string;
  deprecatedInVersion: string | null;
  replacementSymbol: string | null;
  status: string;
}

export interface ResolvedGraphNode {
  id: string;
  path: string;
  label?: string;
  category?: string;
}

export interface ResolvedGraphEdge {
  source: string;
  target: string;
}

export interface ResolvedRepoContext {
  repositoryId: string;
  name: string;
  fullName: string;
  defaultBranch: string;
  language: string;
  /** Null until a sweep has scanned the repository. */
  healthScore: number | null;
  outdatedDepsCount: number;
  deprecatedApisCount: number;
  githubAccessToken: string | null;
  allPaths: string[];
  graphNodes: ResolvedGraphNode[];
  graphEdges: ResolvedGraphEdge[];
  findings: ResolvedFindingItem[];
}

export interface RepoFileReadResult {
  ok: boolean;
  path: string;
  requestedPath: string;
  totalLines?: number;
  startLine?: number;
  endLine?: number;
  truncated?: boolean;
  outline?: string[];
  content?: string;
  findings?: ResolvedFindingItem[];
  note?: string;
  error?: string;
}

function cleanRepoPath(rawPath: string): string {
  return (rawPath || "")
    .trim()
    .replace(/\\/g, "/")
    .replace(/^\.?\//, "");
}

function flattenFileTree(nodes: unknown): string[] {
  const paths: string[] = [];
  if (!Array.isArray(nodes)) return paths;

  const walk = (items: unknown[]) => {
    for (const item of items) {
      if (typeof item === "string") {
        paths.push(cleanRepoPath(item));
        continue;
      }
      if (!item || typeof item !== "object") continue;
      const obj = item as Record<string, unknown>;
      if (obj.type === "file" && typeof obj.path === "string") {
        paths.push(cleanRepoPath(obj.path));
      }
      if (Array.isArray(obj.children)) {
        walk(obj.children);
      }
    }
  };

  walk(nodes);
  return paths;
}

function parseGraphData(architectureGraph: unknown): {
  nodes: ResolvedGraphNode[];
  edges: ResolvedGraphEdge[];
} {
  if (!architectureGraph || typeof architectureGraph !== "object") {
    return { nodes: [], edges: [] };
  }
  const graph = architectureGraph as Record<string, unknown>;
  const rawNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
  const rawEdges = Array.isArray(graph.edges) ? graph.edges : [];

  const nodes: ResolvedGraphNode[] = [];
  for (const n of rawNodes) {
    if (!n || typeof n !== "object") continue;
    const item = n as Record<string, unknown>;
    if (typeof item.id === "string" && typeof item.path === "string") {
      nodes.push({
        id: item.id,
        path: cleanRepoPath(item.path),
        label: typeof item.label === "string" ? item.label : undefined,
        category: typeof item.category === "string" ? item.category : undefined,
      });
    }
  }

  const edges: ResolvedGraphEdge[] = [];
  for (const e of rawEdges) {
    if (!e || typeof e !== "object") continue;
    const item = e as Record<string, unknown>;
    if (typeof item.source === "string" && typeof item.target === "string") {
      edges.push({ source: item.source, target: item.target });
    }
  }

  return { nodes, edges };
}

function buildGitHubHeaders(token: string | null, acceptRaw = false): Record<string, string> {
  const headers: Record<string, string> = {
    Accept: acceptRaw ? "application/vnd.github.raw+json" : "application/vnd.github.v3+json",
    "User-Agent": "GRAFT-Architecture-Engine",
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

/**
 * Resolves a connected user repository plus GitHub token, DB findings, tree paths, and graph edges.
 */
export async function resolveRepoContext(opts: {
  userId: string;
  repositoryId?: string;
  repoName?: string;
}): Promise<ResolvedRepoContext | null> {
  const { userId, repositoryId, repoName } = opts;
  if (!userId) return null;

  // 1. Pick the target repository using names only. A supplied repositoryId must
  //    match one of the user's repositories; it never falls back to another one.
  let targetId: string | null = null;
  if (repositoryId) {
    const owned = await prisma.repository.findFirst({
      where: { id: repositoryId, userId },
      select: { id: true },
    });
    if (!owned) return null;
    targetId = owned.id;
  } else {
    const candidates = await prisma.repository.findMany({
      where: { userId },
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, fullName: true },
    });
    if (candidates.length === 0) return null;
    let picked = candidates[0];
    if (repoName && repoName.trim().length > 0) {
      const needle = repoName.trim().toLowerCase();
      picked =
        candidates.find((r) => r.fullName.toLowerCase() === needle) ??
        candidates.find((r) => r.name.toLowerCase() === needle) ??
        candidates.find((r) => r.fullName.toLowerCase().includes(needle)) ??
        candidates.find((r) => r.name.toLowerCase().includes(needle)) ??
        picked;
    }
    targetId = picked.id;
  }

  // 2. Load the saved graph, file tree, and findings for that one repository only.
  const [userRecord, repo] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { githubAccessToken: true },
    }),
    prisma.repository.findFirst({
      where: { id: targetId, userId },
      select: {
        id: true,
        name: true,
        fullName: true,
        defaultBranch: true,
        language: true,
        healthScore: true,
        lastScanAt: true,
        outdatedDepsCount: true,
        deprecatedApisCount: true,
        architectureGraph: true,
        fileTree: true,
        findings: {
          orderBy: { lineNumber: "asc" },
          take: 100,
          select: {
            filePath: true,
            lineNumber: true,
            symbolName: true,
            deprecatedInVersion: true,
            replacementSymbol: true,
            status: true,
          },
        },
      },
    }),
  ]);

  if (!repo) return null;

  const { nodes, edges } = parseGraphData(repo.architectureGraph);
  const pathSet = new Set<string>([
    ...flattenFileTree(repo.fileTree),
    ...nodes.map((n) => n.path),
    ...repo.findings.map((f) => cleanRepoPath(f.filePath)),
  ]);

  // If DB tree is empty or tiny, attempt a live tree check from GitHub safely
  if (pathSet.size < 3 && userRecord?.githubAccessToken) {
    try {
      const treeRes = await fetch(
        `https://api.github.com/repos/${repo.fullName}/git/trees/${encodeURIComponent(
          repo.defaultBranch || "main"
        )}?recursive=1`,
        {
          headers: buildGitHubHeaders(userRecord.githubAccessToken),
          signal: AbortSignal.timeout(6000),
        }
      );
      if (treeRes.ok) {
        const treeJson = await treeRes.json();
        if (Array.isArray(treeJson?.tree)) {
          for (const entry of treeJson.tree) {
            if (entry?.type !== "blob" || typeof entry.path !== "string") continue;
            const p = cleanRepoPath(entry.path);
            if (
              p.startsWith("node_modules/") ||
              p.startsWith(".git/") ||
              p.startsWith(".next/") ||
              p.startsWith("dist/") ||
              p.startsWith("build/")
            ) {
              continue;
            }
            pathSet.add(p);
          }
        }
      }
    } catch {
      // Fall back cleanly to DB paths
    }
  }

  return {
    repositoryId: repo.id,
    name: repo.name,
    fullName: repo.fullName,
    defaultBranch: repo.defaultBranch || "main",
    language: repo.language || "TypeScript",
    healthScore: repo.lastScanAt ? repo.healthScore : null,
    outdatedDepsCount: repo.lastScanAt ? repo.outdatedDepsCount : 0,
    deprecatedApisCount: repo.lastScanAt ? repo.deprecatedApisCount : 0,
    githubAccessToken: userRecord?.githubAccessToken || null,
    allPaths: Array.from(pathSet).sort(),
    graphNodes: nodes,
    graphEdges: edges,
    findings: repo.findings,
  };
}

const SENSITIVE_FILE = /\.(pem|key|p12|pfx|keystore|jks)$|(^|\/)(id_rsa|id_ed25519|id_ecdsa)(\.pub)?$/i;

/** Dotfiles or folders (.env, .git, .npmrc, ...) and private-key files. */
export function isSensitiveRepoPath(path: string): boolean {
  const cleaned = path.replace(/\\/g, "/");
  return cleaned.split("/").some((segment) => segment.startsWith(".")) || SENSITIVE_FILE.test(cleaned);
}

/**
 * Resolves shorthand filenames or slightly imprecise paths against the repository's known file paths.
 */
export function resolveRepoPath(allPaths: string[], inputPath: string): string {
  const cleaned = cleanRepoPath(inputPath);
  if (!cleaned) return "";

  const exact = allPaths.find((p) => p === cleaned);
  if (exact) return exact;

  const lowerCleaned = cleaned.toLowerCase();
  const caseInsensitive = allPaths.find((p) => p.toLowerCase() === lowerCleaned);
  if (caseInsensitive) return caseInsensitive;

  const suffixMatches = allPaths.filter(
    (p) =>
      p.toLowerCase().endsWith(`/${lowerCleaned}`) ||
      p.toLowerCase() === lowerCleaned
  );
  if (suffixMatches.length > 0) {
    suffixMatches.sort((a, b) => a.length - b.length);
    return suffixMatches[0];
  }

  return cleaned;
}

/**
 * Lists repository files matching optional directory or pattern filters.
 */
export function listRepoFiles(
  ctx: ResolvedRepoContext,
  opts?: { directory?: string; pattern?: string; limit?: number }
) {
  const dirFilter = opts?.directory ? cleanRepoPath(opts.directory).toLowerCase() : "";
  const pattern = opts?.pattern ? opts.pattern.trim().toLowerCase() : "";
  const limit = Math.min(Math.max(opts?.limit ?? 120, 10), 250);

  let matched = ctx.allPaths;

  if (dirFilter) {
    matched = matched.filter(
      (p) => p.toLowerCase().startsWith(`${dirFilter}/`) || p.toLowerCase().startsWith(dirFilter)
    );
  }

  if (pattern) {
    const terms = pattern.split(/\s+/).filter(Boolean);
    matched = matched.filter((p) => {
      const lower = p.toLowerCase();
      return terms.every((t) => lower.includes(t));
    });
  }

  const sliced = matched.slice(0, limit);
  return {
    repoFullName: ctx.fullName,
    defaultBranch: ctx.defaultBranch,
    totalKnownFiles: ctx.allPaths.length,
    matchedCount: matched.length,
    returnedCount: sliced.length,
    truncated: matched.length > sliced.length,
    files: sliced,
  };
}

function extractSymbolOutline(lines: string[], maxSymbols = 40): string[] {
  const outline: string[] = [];
  const symbolRegex =
    /^\s*(export\s+)?(default\s+)?(async\s+)?(function\s+\w+|class\s+\w+|interface\s+\w+|type\s+\w+\s*=|enum\s+\w+|const\s+\w+\s*=\s*(async\s*)?(\([^)]*\)|[a-zA-Z0-9_]+)\s*=>|def\s+\w+|model\s+\w+|func\s+\w+)/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (symbolRegex.test(line)) {
      const compact = line.trim().slice(0, 110);
      outline.push(`L${i + 1}: ${compact}`);
      if (outline.length >= maxSymbols) break;
    }
  }
  return outline;
}

function formatNumberedLines(lines: string[], startIndexZeroBased: number, endIndexExclusive: number): string {
  const slice = lines.slice(startIndexZeroBased, endIndexExclusive);
  return slice
    .map((line, idx) => {
      const lineNo = startIndexZeroBased + idx + 1;
      const safeLine =
        line.length > MAX_LINE_CHAR_LENGTH
          ? `${line.slice(0, MAX_LINE_CHAR_LENGTH)} ...[line truncated]`
          : line;
      return `${String(lineNo).padStart(4, " ")} | ${safeLine}`;
    })
    .join("\n");
}

/**
 * Fetches real source file text from GitHub with Antigravity-style chunking so large
 * 1k-5k line files return a manageable preview + symbol outline and targeted ranges.
 */
export async function fetchRealRepoFile(
  ctx: ResolvedRepoContext,
  input: { path: string; startLine?: number; endLine?: number }
): Promise<RepoFileReadResult> {
  const resolvedPath = resolveRepoPath(ctx.allPaths, input.path);
  if (!resolvedPath) {
    return {
      ok: false,
      path: input.path,
      requestedPath: input.path,
      error: "File path could not be resolved.",
    };
  }
  // AI tools may read source files, never secrets or dotfiles (.env, keys, .git, ...).
  if (isSensitiveRepoPath(resolvedPath)) {
    return {
      ok: false,
      path: resolvedPath,
      requestedPath: input.path,
      error: "This file is not readable: dotfiles, environment files, and keys are excluded.",
    };
  }

  const encodedPath = resolvedPath
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");

  const apiUrl = `https://api.github.com/repos/${ctx.fullName}/contents/${encodedPath}?ref=${encodeURIComponent(
    ctx.defaultBranch
  )}`;

  try {
    const res = await fetch(apiUrl, {
      headers: buildGitHubHeaders(ctx.githubAccessToken, false),
      signal: AbortSignal.timeout(9000),
    });

    if (!res.ok) {
      return {
        ok: false,
        path: resolvedPath,
        requestedPath: input.path,
        error:
          res.status === 404
            ? `File "${resolvedPath}" was not found in branch "${ctx.defaultBranch}".`
            : "Source file could not be retrieved from the repository.",
      };
    }

    const data = await res.json();

    if (Array.isArray(data)) {
      const childPaths = data
        .slice(0, 60)
        .map((entry: Record<string, unknown>) => String(entry?.path || entry?.name || ""))
        .filter(Boolean);
      return {
        ok: true,
        path: resolvedPath,
        requestedPath: input.path,
        totalLines: childPaths.length,
        content: `Directory listing for ${resolvedPath}:\n${childPaths.join("\n")}`,
        note: "Requested path is a directory.",
      };
    }

    if (typeof data?.size === "number" && data.size > 450_000) {
      return {
        ok: false,
        path: resolvedPath,
        requestedPath: input.path,
        error: "File exceeds direct inspection size limit (>450 KB).",
      };
    }

    let rawText = "";
    if (typeof data?.content === "string" && data?.encoding === "base64") {
      rawText = Buffer.from(data.content, "base64").toString("utf-8");
    } else if (typeof data?.download_url === "string") {
      const rawRes = await fetch(data.download_url, {
        headers: ctx.githubAccessToken
          ? { Authorization: `Bearer ${ctx.githubAccessToken}`, "User-Agent": "GRAFT-Architecture-Engine" }
          : { "User-Agent": "GRAFT-Architecture-Engine" },
        signal: AbortSignal.timeout(9000),
      });
      if (!rawRes.ok) {
        return {
          ok: false,
          path: resolvedPath,
          requestedPath: input.path,
          error: "Source file could not be retrieved from the repository.",
        };
      }
      rawText = await rawRes.text();
    } else {
      return {
        ok: false,
        path: resolvedPath,
        requestedPath: input.path,
        error: "File does not contain readable text content.",
      };
    }

    // Reject obvious binary files
    if (rawText.includes("\u0000")) {
      return {
        ok: false,
        path: resolvedPath,
        requestedPath: input.path,
        error: "Binary file skipped.",
      };
    }

    const lines = rawText.split(/\r?\n/);
    const totalLines = lines.length;
    const hasExplicitRange =
      typeof input.startLine === "number" || typeof input.endLine === "number";

    let startLine = 1;
    let endLine = totalLines;
    let truncated = false;
    let outline: string[] | undefined;
    let note: string | undefined;

    if (hasExplicitRange) {
      startLine = Math.max(1, Math.floor(input.startLine ?? 1));
      if (startLine > totalLines) {
        return {
          ok: true,
          path: resolvedPath,
          requestedPath: input.path,
          totalLines,
          startLine: totalLines,
          endLine: totalLines,
          truncated: false,
          content: "",
          note: `Requested startLine ${startLine} exceeds file length (${totalLines} lines).`,
        };
      }
      const requestedEnd =
        typeof input.endLine === "number"
          ? Math.max(startLine, Math.floor(input.endLine))
          : startLine + DEFAULT_LARGE_PREVIEW_LINES - 1;
      endLine = Math.min(totalLines, requestedEnd, startLine + MAX_RANGE_LINES - 1);
      truncated = endLine < totalLines || startLine > 1;
      if (requestedEnd > endLine && requestedEnd <= totalLines) {
        note = `Range clamped to ${MAX_RANGE_LINES} lines (showing ${startLine}-${endLine} of ${totalLines}). Request additional ranges with startLine/endLine if needed.`;
      }
    } else if (totalLines > FULL_FILE_LINE_THRESHOLD) {
      startLine = 1;
      endLine = DEFAULT_LARGE_PREVIEW_LINES;
      truncated = true;
      outline = extractSymbolOutline(lines);
      note = `Large file (${totalLines} lines). Showing lines 1-${endLine} and extracted symbol outline. Call read_repo_file with startLine and endLine (max ${MAX_RANGE_LINES} lines/call) to inspect deeper sections.`;
    }

    const formatted = formatNumberedLines(lines, startLine - 1, endLine);
    const fileFindings = ctx.findings.filter(
      (f) => cleanRepoPath(f.filePath) === resolvedPath
    );

    return {
      ok: true,
      path: resolvedPath,
      requestedPath: input.path,
      totalLines,
      startLine,
      endLine,
      truncated,
      outline,
      content: formatted,
      findings: fileFindings.length > 0 ? fileFindings : undefined,
      note,
    };
  } catch {
    return {
      ok: false,
      path: resolvedPath,
      requestedPath: input.path,
      error: "File retrieval timed out or could not reach the repository provider.",
    };
  }
}

/**
 * Reads multiple repository files in parallel, returning combined content and resolved file paths.
 */
export async function fetchRealRepoFilesBatch(
  ctx: ResolvedRepoContext,
  requests: Array<{ path: string; startLine?: number; endLine?: number }>
) {
  const limitedRequests = requests.slice(0, 12);
  const results = await Promise.all(limitedRequests.map((req) => fetchRealRepoFile(ctx, req)));
  const inspectedFiles = normalizeInspectedFiles(
    results.map((r) => (r.path && !r.path.includes(" ") ? r.path : r.requestedPath))
  );

  return {
    repoFullName: ctx.fullName,
    defaultBranch: ctx.defaultBranch,
    inspectedFiles,
    files: results,
  };
}

/**
 * Searches file paths, DB deprecation findings, and real repository source lines for a query.
 */
export async function searchRealRepoCode(
  ctx: ResolvedRepoContext,
  input: { query: string; pathPrefix?: string; maxFiles?: number }
) {
  const query = (input.query || "").trim();
  const queryLower = query.toLowerCase();
  const terms = queryLower.split(/\s+/).filter((t) => t.length >= 2);
  const prefix = input.pathPrefix ? cleanRepoPath(input.pathPrefix).toLowerCase() : "";
  const maxFiles = Math.min(Math.max(input.maxFiles ?? 8, 1), 15);

  const pool = prefix
    ? ctx.allPaths.filter((p) => p.toLowerCase().startsWith(prefix))
    : ctx.allPaths;

  // 1. Score filenames and DB findings
  const pathHits = pool.filter((p) => {
    const lower = p.toLowerCase();
    return lower.includes(queryLower) || terms.some((t) => lower.includes(t));
  });

  const findingHits = ctx.findings.filter(
    (f) =>
      f.symbolName.toLowerCase().includes(queryLower) ||
      f.filePath.toLowerCase().includes(queryLower) ||
      (f.replacementSymbol || "").toLowerCase().includes(queryLower)
  );

  // 2. Try GitHub Code Search API when token is present
  const githubSearchPaths = new Set<string>();
  if (ctx.githubAccessToken && query.length >= 2) {
    try {
      const searchQ = prefix
        ? `${query} repo:${ctx.fullName} path:${prefix}`
        : `${query} repo:${ctx.fullName}`;
      const res = await fetch(
        `https://api.github.com/search/code?q=${encodeURIComponent(searchQ)}&per_page=${maxFiles}`,
        {
          headers: buildGitHubHeaders(ctx.githubAccessToken, false),
          signal: AbortSignal.timeout(5000),
        }
      );
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json?.items)) {
          for (const item of json.items) {
            if (typeof item?.path === "string") {
              githubSearchPaths.add(cleanRepoPath(item.path));
            }
          }
        }
      }
    } catch {
      // Gracefully fall back to candidate file grep below
    }
  }

  // 3. Assemble candidates and grep real lines in parallel
  const candidatePool = normalizeInspectedFiles([
    ...Array.from(githubSearchPaths),
    ...pathHits,
    ...findingHits.map((f) => cleanRepoPath(f.filePath)),
  ]).slice(0, maxFiles);

  // If no filename/API hits, scan top code files likely to match
  const finalCandidates =
    candidatePool.length > 0
      ? candidatePool
      : pool
          .filter((p) => !p.endsWith(".css") && !p.endsWith(".md"))
          .slice(0, Math.min(8, maxFiles));

  const fileMatches: Array<{
    path: string;
    matchingLines: Array<{ lineNumber: number; text: string }>;
  }> = [];

  if (finalCandidates.length > 0) {
    const fetched = await fetchRealRepoFilesBatch(
      ctx,
      finalCandidates.map((p) => ({ path: p, startLine: 1, endLine: 350 }))
    );

    for (const file of fetched.files) {
      if (!file.ok || !file.content) continue;
      const rawLines = file.content.split("\n");
      const lineHits: Array<{ lineNumber: number; text: string }> = [];

      for (const numberedLine of rawLines) {
        const sepIdx = numberedLine.indexOf(" | ");
        const lineNo = parseInt(numberedLine.slice(0, sepIdx).trim(), 10);
        const body = sepIdx >= 0 ? numberedLine.slice(sepIdx + 3) : numberedLine;
        const bodyLower = body.toLowerCase();

        if (
          bodyLower.includes(queryLower) ||
          (terms.length > 1 && terms.every((t) => bodyLower.includes(t)))
        ) {
          lineHits.push({
            lineNumber: Number.isNaN(lineNo) ? 1 : lineNo,
            text: body.trim().slice(0, 200),
          });
          if (lineHits.length >= 10) break;
        }
      }

      if (
        lineHits.length > 0 ||
        githubSearchPaths.has(file.path) ||
        pathHits.includes(file.path)
      ) {
        fileMatches.push({ path: file.path, matchingLines: lineHits });
      }
    }
  }

  const inspectedFiles = normalizeInspectedFiles([
    ...fileMatches.map((m) => m.path),
    ...findingHits.map((f) => f.filePath),
  ]);

  return {
    repoFullName: ctx.fullName,
    query,
    matchedPathNames: pathHits.slice(0, 20),
    matchingFindings: findingHits.slice(0, 15),
    codeMatches: fileMatches,
    inspectedFiles,
  };
}

/**
 * Gathers verified files, package.json, graph edges, and DB findings in parallel
 * so sub-agents remain 100% grounded in actual repository code.
 */
export async function buildSubAgentGroundedContext(
  ctx: ResolvedRepoContext,
  opts: {
    candidatePaths?: string[];
    queryHint?: string;
    includePackageJson?: boolean;
  }
): Promise<{
  formattedContext: string;
  inspectedFiles: string[];
  repoFullName: string;
}> {
  const requested = (opts.candidatePaths ?? [])
    .map((p) => resolveRepoPath(ctx.allPaths, p))
    .filter(Boolean);

  const hintTerms = (opts.queryHint || "")
    .toLowerCase()
    .split(/[^a-z0-9_.-]+/)
    .filter((w) => w.length >= 3);

  const hintMatchedPaths = ctx.allPaths.filter((p) => {
    const lower = p.toLowerCase();
    return hintTerms.some((term) => lower.includes(term));
  });

  // Resolve 1-hop graph neighbors for requested or hint-matched files
  const nodeById = new Map<string, string>();
  const nodeIdByPath = new Map<string, string>();
  for (const node of ctx.graphNodes) {
    nodeById.set(node.id, node.path);
    nodeIdByPath.set(node.path, node.id);
  }

  const neighborPaths: string[] = [];
  const edgeLines: string[] = [];
  const seedSet = new Set([...requested, ...hintMatchedPaths.slice(0, 4)]);

  for (const edge of ctx.graphEdges) {
    const srcPath = nodeById.get(edge.source);
    const dstPath = nodeById.get(edge.target);
    if (!srcPath || !dstPath) continue;
    if (seedSet.has(srcPath) || seedSet.has(dstPath) || seedSet.size === 0) {
      edgeLines.push(`${srcPath} -> ${dstPath}`);
      if (seedSet.has(srcPath)) neighborPaths.push(dstPath);
      if (seedSet.has(dstPath)) neighborPaths.push(srcPath);
    }
  }

  const findingPaths = ctx.findings.map((f) => cleanRepoPath(f.filePath));
  const includePkg = opts.includePackageJson !== false && ctx.allPaths.includes("package.json");

  const chosenPaths = normalizeInspectedFiles([
    ...requested,
    ...(includePkg ? ["package.json"] : []),
    ...hintMatchedPaths.slice(0, 4),
    ...findingPaths.slice(0, 3),
    ...neighborPaths.slice(0, 3),
  ]).slice(0, MAX_SUBAGENT_CONTEXT_FILES);

  const fetched =
    chosenPaths.length > 0
      ? await fetchRealRepoFilesBatch(
          ctx,
          chosenPaths.map((path) => ({ path, startLine: 1, endLine: 240 }))
        )
      : { repoFullName: ctx.fullName, defaultBranch: ctx.defaultBranch, inspectedFiles: [], files: [] };

  const readableFiles = fetched.files.filter((f) => f.ok && f.content);
  const failedFiles = fetched.files.filter((f) => !f.ok);

  const fileSections = readableFiles
    .map((f) => {
      const rangeHeader =
        f.startLine && f.endLine && f.totalLines
          ? `lines ${f.startLine}-${f.endLine} of ${f.totalLines}`
          : "excerpt";
      const outlineBlock =
        f.outline && f.outline.length > 0
          ? `\n[Symbol Outline]\n${f.outline.slice(0, 20).join("\n")}`
          : "";
      const noteBlock = f.note ? `\n[Note: ${f.note}]` : "";
      return `=== FILE: ${f.path} (${rangeHeader}) ===${noteBlock}${outlineBlock}\n${f.content}\n=== END FILE ===`;
    })
    .join("\n\n");

  const findingLines = ctx.findings
    .slice(0, 20)
    .map(
      (f) =>
        `- ${f.filePath}:${f.lineNumber} | symbol: \`${f.symbolName}\`${
          f.replacementSymbol ? ` -> replacement: \`${f.replacementSymbol}\`` : ""
        } [${f.status}]`
    )
    .join("\n");

  const missingSection =
    failedFiles.length > 0
      ? `Files attempted but unavailable from remote source:\n${failedFiles
          .map((f) => `- ${f.path}: ${f.error || "Unavailable"}`)
          .join("\n")}`
      : "";

  const formattedContext = `
VERIFIED REPOSITORY METADATA (GROUND TRUTH):
- Repository: ${ctx.fullName} (branch: ${ctx.defaultBranch})
- Primary Language: ${ctx.language}
- Health Score: ${ctx.healthScore === null ? "unscanned (no sweep has run yet; do not state a score)" : `${ctx.healthScore}/100`} | Outdated Deps: ${ctx.outdatedDepsCount} | Flagged APIs: ${ctx.deprecatedApisCount}
- Known Repository Files (${ctx.allPaths.length} total, top 100 shown):
${ctx.allPaths.slice(0, 100).join("\n")}

VERIFIED DEPENDENCY GRAPH EDGES (${Math.min(edgeLines.length, 40)} shown):
${edgeLines.length > 0 ? edgeLines.slice(0, 40).join("\n") : "None recorded in architectureGraph."}

RECORDED DEPRECATION FINDINGS IN DATABASE (${ctx.findings.length} total):
${findingLines || "No recorded deprecation findings yet."}

${missingSection}

RETRIEVED SOURCE CODE (${readableFiles.length} file(s) fetched live from GitHub):
${fileSections || "No source files were retrieved from the repository."}
`.trim();

  return {
    formattedContext,
    inspectedFiles: normalizeInspectedFiles([
      ...readableFiles.map((f) => f.path),
      ...chosenPaths,
    ]),
    repoFullName: ctx.fullName,
  };
}
