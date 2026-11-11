import { prisma } from "@/lib/prisma";

export interface PushFileUpdate {
  path: string;
  content: string;
}

export interface PushGitHubPrOptions {
  userId: string;
  repositoryId?: string;
  repositoryName?: string;
  scanJobId?: string;
  branchName?: string;
  prTitle?: string;
  prBody?: string;
  commitMessage?: string;
  files?: PushFileUpdate[];
}

export type PushGitHubPrResult =
  | {
      ok: true;
      repositoryFullName: string;
      branchName: string;
      prUrl: string;
      prNumber: number;
      prTitle: string;
      commitSha: string;
      committedFiles: string[];
    }
  | {
      ok: false;
      status: number;
      error: string;
    };

function cleanPath(p: string): string {
  return (p || "").trim().replace(/\\/g, "/").replace(/^\.?\//, "");
}

function buildGhHeaders(token: string): Record<string, string> {
  return {
    "User-Agent": "graft-migration-engine",
    Accept: "application/vnd.github.v3+json",
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };
}

function sanitizeGitHubFailure(status: number, context: string): string {
  if (status === 401 || status === 403) {
    return `GitHub permission denied while ${context}. Ensure your GitHub token has repository write access.`;
  }
  if (status === 404) {
    return `Repository or target branch was not found on GitHub while ${context}.`;
  }
  if (status === 422) {
    return `GitHub rejected the request while ${context} (branch conflict or invalid commit state).`;
  }
  return `GitHub request failed while ${context}. Please try again later.`;
}

function applyFindingReplacement(
  sourceText: string,
  originalCode: string | null,
  proposedCode: string | null,
  lineNumber: number
): string {
  if (!proposedCode) return sourceText;

  // 1. Exact substring replacement
  if (originalCode && sourceText.includes(originalCode)) {
    return sourceText.replace(originalCode, proposedCode);
  }

  // 2. Normalized trimmed-line replacement anchored near lineNumber
  if (originalCode) {
    const trimmedTarget = originalCode.trim();
    if (trimmedTarget) {
      const lines = sourceText.split("\n");
      const centerIdx = Math.max(0, Math.min(lines.length - 1, (lineNumber || 1) - 1));
      let bestIdx = -1;
      let bestDist = Number.POSITIVE_INFINITY;

      for (let i = 0; i < lines.length; i++) {
        if (lines[i].trim() === trimmedTarget || lines[i].includes(trimmedTarget)) {
          const dist = Math.abs(i - centerIdx);
          if (dist < bestDist) {
            bestDist = dist;
            bestIdx = i;
          }
        }
      }

      if (bestIdx >= 0) {
        const leadingIndent = lines[bestIdx].match(/^(\s*)/)?.[1] || "";
        const replacementLines = proposedCode
          .replace(/\r\n/g, "\n")
          .split("\n")
          .map((l, offset) => (offset === 0 && !l.startsWith(leadingIndent) ? `${leadingIndent}${l.trimStart()}` : l));
        lines.splice(bestIdx, 1, ...replacementLines);
        return lines.join("\n");
      }
    }
  }

  return sourceText;
}

/**
 * Resolves modified files (from explicit input or staged DeprecationFindings), creates a clean
 * atomic commit on a new branch via GitHub Git Data API, opens a real Pull Request, and syncs DB state.
 */
export async function pushGitHubMigrationPr(
  opts: PushGitHubPrOptions
): Promise<PushGitHubPrResult> {
  const { userId, repositoryId, repositoryName, scanJobId } = opts;
  if (!userId) {
    return { ok: false, status: 401, error: "Unauthorized." };
  }

  const repos = await prisma.repository.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    include: {
      user: { select: { githubAccessToken: true } },
    },
  });

  if (repos.length === 0) {
    return { ok: false, status: 404, error: "No connected repositories found." };
  }

  let repo = repositoryId ? repos.find((r) => r.id === repositoryId) : undefined;
  if (!repo && repositoryName?.trim()) {
    const needle = repositoryName.trim().toLowerCase();
    repo =
      repos.find((r) => r.fullName.toLowerCase() === needle) ??
      repos.find((r) => r.name.toLowerCase() === needle) ??
      repos.find((r) => r.fullName.toLowerCase().includes(needle)) ??
      repos.find((r) => r.name.toLowerCase().includes(needle));
  }
  if (!repo && !repositoryId && !repositoryName && repos.length === 1) {
    repo = repos[0];
  }

  if (!repo) {
    return { ok: false, status: 404, error: "Target repository not found." };
  }

  const ghToken = repo.user?.githubAccessToken;
  if (!ghToken) {
    return {
      ok: false,
      status: 400,
      error: "No GitHub access token found for this account. Please reconnect GitHub.",
    };
  }

  const ghHeaders = buildGhHeaders(ghToken);
  const defaultBranch = repo.defaultBranch || "main";

  // 1. Fetch base branch ref + tree SHA
  let baseSha = "";
  let baseTreeSha = "";
  try {
    const refRes = await fetch(
      `https://api.github.com/repos/${repo.fullName}/git/ref/heads/${encodeURIComponent(defaultBranch)}`,
      { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
    );
    if (!refRes.ok) {
      return {
        ok: false,
        status: refRes.status,
        error: sanitizeGitHubFailure(refRes.status, "fetching base branch"),
      };
    }
    const refData = await refRes.json();
    baseSha = refData?.object?.sha || "";
    if (!baseSha) {
      return { ok: false, status: 400, error: "Could not resolve default branch head commit." };
    }

    const commitRes = await fetch(
      `https://api.github.com/repos/${repo.fullName}/git/commits/${encodeURIComponent(baseSha)}`,
      { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
    );
    if (!commitRes.ok) {
      return {
        ok: false,
        status: commitRes.status,
        error: sanitizeGitHubFailure(commitRes.status, "reading base commit tree"),
      };
    }
    const commitData = await commitRes.json();
    baseTreeSha = commitData?.tree?.sha || "";
    if (!baseTreeSha) {
      return { ok: false, status: 400, error: "Could not resolve repository base tree SHA." };
    }
  } catch {
    return {
      ok: false,
      status: 502,
      error: "Unable to reach GitHub right now. Please try again later.",
    };
  }

  // 2. Collect staged DB findings & build updated file contents
  const findings = await prisma.deprecationFinding.findMany({
    where: {
      repositoryId: repo.id,
      status: { in: ["PATCHED", "PENDING"] },
    },
    orderBy: [{ status: "asc" }, { lineNumber: "asc" }],
    take: 25,
  });

  const fileChangesMap = new Map<string, string>();
  const matchedFindingIds: string[] = [];

  if (Array.isArray(opts.files) && opts.files.length > 0) {
    for (const file of opts.files) {
      const cleaned = cleanPath(file.path);
      if (cleaned && typeof file.content === "string") {
        fileChangesMap.set(cleaned, file.content);
      }
    }
    for (const f of findings) {
      if (fileChangesMap.has(cleanPath(f.filePath))) {
        matchedFindingIds.push(f.id);
      }
    }
  } else if (findings.length > 0) {
    const byFile = new Map<string, typeof findings>();
    for (const f of findings) {
      if (!f.proposedCode) continue;
      const p = cleanPath(f.filePath);
      const list = byFile.get(p) || [];
      list.push(f);
      byFile.set(p, list);
    }

    for (const [filePath, fileFindings] of byFile.entries()) {
      const encodedPath = filePath
        .split("/")
        .map((seg) => encodeURIComponent(seg))
        .join("/");
      try {
        const contentRes = await fetch(
          `https://api.github.com/repos/${repo.fullName}/contents/${encodedPath}?ref=${encodeURIComponent(baseSha)}`,
          { headers: ghHeaders, signal: AbortSignal.timeout(8000) }
        );
        if (!contentRes.ok) continue;
        const contentJson = await contentRes.json();
        if (typeof contentJson?.content !== "string" || contentJson?.encoding !== "base64") {
          continue;
        }
        const originalFileText = Buffer.from(contentJson.content, "base64").toString("utf-8");
        let updatedText = originalFileText;
        const appliedHere: string[] = [];

        for (const f of fileFindings) {
          const next = applyFindingReplacement(
            updatedText,
            f.originalCode,
            f.proposedCode,
            f.lineNumber
          );
          if (next !== updatedText) {
            updatedText = next;
            appliedHere.push(f.id);
          }
        }

        if (updatedText !== originalFileText) {
          fileChangesMap.set(filePath, updatedText);
          matchedFindingIds.push(...appliedHere);
        }
      } catch {
        // Skip unreachable file cleanly
      }
    }
  }

  if (fileChangesMap.size === 0) {
    return {
      ok: false,
      status: 400,
      error:
        "No concrete file changes or matching staged patches were ready to commit. Inspect/edit the target files first before pushing a Pull Request.",
    };
  }

  const branchSuffix = Date.now().toString().slice(-5);
  const branchName = (opts.branchName || "")
    .trim()
    .replace(/[^a-zA-Z0-9/_-]/g, "-") ||
    `graft/modernize-${repo.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${branchSuffix}`;

  const prTitle =
    opts.prTitle?.trim() ||
    `chore(modernization): update ${fileChangesMap.size} file${fileChangesMap.size === 1 ? "" : "s"}`;

  const commitMessage = opts.commitMessage?.trim() || prTitle;

  const committedFiles = Array.from(fileChangesMap.keys());

  try {
    // 3. Create blobs & tree atomically on GitHub
    const blobEntries = await Promise.all(
      Array.from(fileChangesMap.entries()).map(async ([path, content]) => {
        const blobRes = await fetch(`https://api.github.com/repos/${repo!.fullName}/git/blobs`, {
          method: "POST",
          headers: ghHeaders,
          body: JSON.stringify({ content, encoding: "utf-8" }),
          signal: AbortSignal.timeout(8000),
        });
        if (!blobRes.ok) {
          throw new Error(String(blobRes.status));
        }
        const blobJson = await blobRes.json();
        return {
          path,
          mode: "100644" as const,
          type: "blob" as const,
          sha: blobJson.sha as string,
        };
      })
    );

    const treeRes = await fetch(`https://api.github.com/repos/${repo.fullName}/git/trees`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: blobEntries,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!treeRes.ok) {
      return {
        ok: false,
        status: treeRes.status,
        error: sanitizeGitHubFailure(treeRes.status, "building commit tree"),
      };
    }
    const treeJson = await treeRes.json();

    const newCommitRes = await fetch(`https://api.github.com/repos/${repo.fullName}/git/commits`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        message: commitMessage,
        tree: treeJson.sha,
        parents: [baseSha],
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!newCommitRes.ok) {
      return {
        ok: false,
        status: newCommitRes.status,
        error: sanitizeGitHubFailure(newCommitRes.status, "creating commit"),
      };
    }
    const newCommitJson = await newCommitRes.json();
    const commitSha = String(newCommitJson.sha || "");

    const createRefRes = await fetch(`https://api.github.com/repos/${repo.fullName}/git/refs`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        ref: `refs/heads/${branchName}`,
        sha: commitSha,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!createRefRes.ok) {
      return {
        ok: false,
        status: createRefRes.status,
        error: sanitizeGitHubFailure(createRefRes.status, "creating branch"),
      };
    }

    const defaultChangesList = committedFiles.map((f) => `- \`${f}\``).join("\n");
    const bodyText =
      opts.prBody?.trim() ||
      `## Graft Modernization Pull Request\n\n### Updated Files:\n${defaultChangesList}\n\n---\n*Created via Graft Modernization Engine.*`;

    const prRes = await fetch(`https://api.github.com/repos/${repo.fullName}/pulls`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        title: prTitle,
        head: branchName,
        base: defaultBranch,
        body: bodyText,
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (!prRes.ok) {
      return {
        ok: false,
        status: prRes.status,
        error: sanitizeGitHubFailure(prRes.status, "opening Pull Request"),
      };
    }

    const prData = await prRes.json();
    const prUrl = String(prData.html_url || "");
    const prNumber = Number(prData.number || 0);

    // 4. Sync findings, scan job, and notification
    if (matchedFindingIds.length > 0) {
      await prisma.deprecationFinding.updateMany({
        where: {
          repositoryId: repo.id,
          id: { in: matchedFindingIds },
        },
        data: { status: "PR_OPENED" },
      });
    }

    if (scanJobId) {
      await prisma.scanJob
        .update({
          where: { id: scanJobId },
          data: {
            summary: `Approved & pushed to GitHub PR #${prNumber}: ${prUrl}`,
          },
        })
        .catch(() => {});
    }

    await prisma.notification
      .create({
        data: {
          userId,
          title: `Pull Request Created: ${repo.name}`,
          message: `Pushed ${committedFiles.length} updated file(s) to GitHub PR #${prNumber}.`,
          type: "SUCCESS",
          details: `Branch: ${branchName} | PR: ${prUrl}`,
          actionUrl: prUrl,
          actionLabel: "View on GitHub",
        },
      })
      .catch(() => {});

    return {
      ok: true,
      repositoryFullName: repo.fullName,
      branchName,
      prUrl,
      prNumber,
      prTitle,
      commitSha,
      committedFiles,
    };
  } catch (err) {
    const code = Number((err as Error)?.message);
    return {
      ok: false,
      status: Number.isFinite(code) && code >= 400 ? code : 502,
      error: Number.isFinite(code)
        ? sanitizeGitHubFailure(code, "uploading file blobs")
        : "Unable to push changes to GitHub right now. Please try again later.",
    };
  }
}

