import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { verifyAndSelfHealWithE2B } from "@/lib/sandbox/e2b-verifier";
import { readStageLogs, STAGED_PR_BODY_MAX_CHARS } from "@/lib/automation/pipeline-stages";
import { updatePackageJsonVersions } from "@/lib/ast/manifest-edit";
import { applyExactSnippetEdit } from "@/lib/ast/snippet-edit";

export interface PushFileUpdate {
  path: string;
  content: string;
}

/** Where a pull request was opened from. Stored on every PullRequest row. */
export type PullRequestSource = "PIPELINE" | "REVIEW" | "AGENT_STUDIO" | "SECURITY";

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
  /** Which surface opened the PR. Defaults to REVIEW. */
  source?: PullRequestSource;
  /** Create the "Pull Request Created" notification. Defaults to true. */
  notify?: boolean;
}

function findingKey(f: { filePath: string; symbolName: string }): string {
  return `${cleanPath(f.filePath)}::${f.symbolName}`;
}

/**
 * Records the opened PR and links it to the owned run. A staged run becomes
 * COMPLETED and its Stage 5 record carries the PR link, so every pipeline view
 * shows "View PR" after a push from any surface.
 */
async function recordOpenedPullRequest(opts: {
  userId: string;
  repositoryId: string;
  scanJobId?: string;
  number: number;
  url: string;
  title: string;
  branchName: string;
  source: PullRequestSource;
  filesChanged: number;
}): Promise<void> {
  const ownedJob = opts.scanJobId
    ? await prisma.scanJob
        .findFirst({
          where: { id: opts.scanJobId, userId: opts.userId, repositoryId: opts.repositoryId },
          select: { id: true, status: true, stageLogs: true },
        })
        .catch(() => null)
    : null;

  if (opts.number > 0 && opts.url) {
    await prisma.pullRequest
      .upsert({
        where: { repositoryId_number: { repositoryId: opts.repositoryId, number: opts.number } },
        create: {
          userId: opts.userId,
          repositoryId: opts.repositoryId,
          scanJobId: ownedJob?.id ?? null,
          number: opts.number,
          url: opts.url,
          title: opts.title.slice(0, 300),
          branchName: opts.branchName.slice(0, 200),
          source: opts.source,
          filesChanged: opts.filesChanged,
        },
        update: {},
      })
      .catch(() => {});
  }

  if (!ownedJob) return;
  const logs = readStageLogs(ownedJob.stageLogs);
  await prisma.scanJob
    .update({
      where: { id: ownedJob.id },
      data: {
        summary: `Approved & pushed to GitHub PR #${opts.number}: ${opts.url}`,
        ...(ownedJob.status === "STAGED" ? { status: "COMPLETED" } : {}),
        stageLogs: {
          ...logs,
          step5: {
            ...logs.step5,
            status: "completed",
            prUrl: opts.url,
            prNumber: opts.number,
            branchName: opts.branchName,
            // An approved staged run: replace its staged lines ("Nothing was pushed
            // to GitHub") with what actually happened, so the run never contradicts
            // its own PR. Stage 5's automatic path writes its own logs.
            ...(opts.source === "PIPELINE"
              ? {}
              : {
                  logs: [
                    `[PRGenerator] Approved by the repository owner in ${opts.source === "REVIEW" ? "Migration Studio" : "Graft"}.`,
                    `[PRGenerator] Pre-push sandbox gate passed on the exact file${opts.filesChanged === 1 ? "" : "s"} being committed.`,
                    `[PRGenerator] Opened PR #${opts.number} with ${opts.filesChanged} file${opts.filesChanged === 1 ? "" : "s"} on branch ${opts.branchName}.`,
                  ],
                }),
          },
        } as unknown as Prisma.InputJsonValue,
      },
      select: { id: true },
    })
    .catch(() => {});
}

/**
 * Reads the PR title and description a staged pipeline run saved on its Stage 5
 * record. Scoped to the user and repository; returns null when the run is not
 * theirs or saved no description.
 */
async function loadStagedPrDescription(
  userId: string,
  repositoryId: string,
  scanJobId: string
): Promise<{ title: string; body: string } | null> {
  const job = await prisma.scanJob
    .findFirst({
      where: { id: scanJobId, userId, repositoryId },
      select: { stageLogs: true },
    })
    .catch(() => null);
  if (!job) return null;
  const step5 = readStageLogs(job.stageLogs).step5;
  const title = typeof step5?.prTitle === "string" ? step5.prTitle.trim().slice(0, 250) : "";
  const body =
    typeof step5?.prBody === "string" ? step5.prBody.trim().slice(0, STAGED_PR_BODY_MAX_CHARS) : "";
  if (!title || !body) return null;
  return { title, body };
}

export interface PrePushDiagnostics {
  exitCode?: number;
  stderr?: string;
  stdout?: string;
  failedFiles?: string[];
  suggestedAction?: string;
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
      reconnectRequired?: boolean;
      verificationFailed?: boolean;
      diagnostics?: PrePushDiagnostics;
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

async function readSafeGitHubErrorReason(
  res: Response,
  context: string
): Promise<{ message: string; reconnectRequired: boolean }> {
  const scopesHeader = res.headers.get("x-oauth-scopes");
  const scopes = scopesHeader
    ? scopesHeader
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
    : null;

  let ghMessage = "";
  try {
    const body = (await res.json()) as { message?: string };
    if (typeof body?.message === "string") {
      ghMessage = body.message.replace(/https?:\/\/\S+/g, "").trim();
    }
  } catch {
    // non-JSON response
  }

  if (res.status === 401) {
    return {
      message: "GitHub token expired or revoked. Please reconnect GitHub.",
      reconnectRequired: true,
    };
  }

  if (res.status === 403) {
    if (scopes && !scopes.includes("repo") && !scopes.includes("public_repo")) {
      return {
        message: `Connected GitHub token only has scope(s) [${scopes.join(", ") || "none"}] and lacks repository write access ('repo'). Reconnect GitHub to authorize write permissions.`,
        reconnectRequired: true,
      };
    }
    if (/OAuth App access restrictions/i.test(ghMessage)) {
      return {
        message:
          "This repository's GitHub organization restricts third-party OAuth App writes. Approve Graft in org OAuth settings or reconnect GitHub.",
        reconnectRequired: true,
      };
    }
    if (/Resource not accessible/i.test(ghMessage)) {
      return {
        message: `Graft cannot write to this repository while ${context}. Install the Graft GitHub App on it with Contents and Pull requests set to Read and write, then try again.`,
        reconnectRequired: true,
      };
    }
  }

  return {
    message: sanitizeGitHubFailure(res.status, context),
    reconnectRequired: res.status === 401 || res.status === 403,
  };
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function resolvePushWriteTarget(opts: {
  upstreamFullName: string;
  defaultBranch: string;
  ghHeaders: Record<string, string>;
}): Promise<
  | { ok: true; writeRepoFullName: string; prHeadPrefix: string | null }
  | { ok: false; status: number; error: string; reconnectRequired?: boolean }
> {
  try {
    const repoMetaRes = await fetch(
      `https://api.github.com/repos/${opts.upstreamFullName}`,
      { headers: opts.ghHeaders, signal: AbortSignal.timeout(8000) }
    );

    if (!repoMetaRes.ok) {
      const detail = await readSafeGitHubErrorReason(repoMetaRes, "checking repository permissions");
      return {
        ok: false,
        status: repoMetaRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }

    const scopesHeader = repoMetaRes.headers.get("x-oauth-scopes");
    const repoMeta = (await repoMetaRes.json()) as {
      private?: boolean;
      permissions?: { push?: boolean; admin?: boolean; maintain?: boolean };
    };

    // Classic OAuth tokens list their scopes in this header. GitHub App user
    // tokens send it empty because their access comes from the App's
    // permissions and installations, which `repoMeta.permissions` reflects.
    const scopes = (scopesHeader ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (scopes.length > 0) {
      const hasWriteScope = repoMeta.private
        ? scopes.includes("repo")
        : scopes.includes("repo") || scopes.includes("public_repo");

      if (!hasWriteScope) {
        return {
          ok: false,
          status: 403,
          reconnectRequired: true,
          error: `Connected GitHub token has scope(s) [${scopes.join(", ")}] and lacks '${
            repoMeta.private ? "repo" : "repo / public_repo"
          }' write access. Click Reconnect GitHub to grant PR write permissions.`,
        };
      }
    }

    // If user can push directly, write to upstream repository
    if (repoMeta.permissions?.push || repoMeta.permissions?.maintain || repoMeta.permissions?.admin) {
      return { ok: true, writeRepoFullName: opts.upstreamFullName, prHeadPrefix: null };
    }

    // Read-only / external repo: create or reuse a fork in the user's account and open a cross-repo PR
    const forkRes = await fetch(
      `https://api.github.com/repos/${opts.upstreamFullName}/forks`,
      {
        method: "POST",
        headers: opts.ghHeaders,
        body: JSON.stringify({ default_branch_only: true }),
        signal: AbortSignal.timeout(10000),
      }
    );

    if (!forkRes.ok) {
      const detail = await readSafeGitHubErrorReason(
        forkRes,
        `forking ${opts.upstreamFullName} for Pull Request`
      );
      return {
        ok: false,
        status: forkRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }

    const forkData = (await forkRes.json()) as {
      full_name?: string;
      owner?: { login?: string };
    };
    const forkFullName = forkData.full_name;
    const forkOwner = forkData.owner?.login;

    if (!forkFullName || !forkOwner) {
      return {
        ok: false,
        status: 502,
        error: `You do not have direct write access to ${opts.upstreamFullName} and automatic fork resolution failed.`,
      };
    }

    // Wait briefly until GitHub finishes initializing the fork's default branch ref
    let forkReady = false;
    for (let attempt = 0; attempt < 6; attempt++) {
      const checkRes = await fetch(
        `https://api.github.com/repos/${forkFullName}/git/ref/heads/${encodeURIComponent(
          opts.defaultBranch
        )}`,
        { headers: opts.ghHeaders, signal: AbortSignal.timeout(6000) }
      );
      if (checkRes.ok) {
        forkReady = true;
        break;
      }
      await sleep(1200);
    }

    if (!forkReady) {
      return {
        ok: false,
        status: 504,
        error: `Fork ${forkFullName} is still initializing on GitHub. Please click Open PR again in a few seconds.`,
      };
    }

    return {
      ok: true,
      writeRepoFullName: forkFullName,
      prHeadPrefix: forkOwner,
    };
  } catch {
    return {
      ok: true,
      writeRepoFullName: opts.upstreamFullName,
      prHeadPrefix: null,
    };
  }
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

  // Names for matching plus the token; never the saved graph or file tree.
  const repos = await prisma.repository.findMany({
    where: { userId },
    orderBy: { updatedAt: "desc" },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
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
      error: "I can't reach your repos without GitHub. Reconnect it in Connect Repos and try again.",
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
    select: {
      id: true,
      filePath: true,
      lineNumber: true,
      symbolName: true,
      replacementSymbol: true,
      originalCode: true,
      proposedCode: true,
    },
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

        if (filePath === "package.json") {
          // Manifest upgrades use the same structural JSON edit as pipeline Stage 3,
          // so the reviewed file and the pipeline-verified file are identical.
          const edit = updatePackageJsonVersions(
            originalFileText,
            fileFindings.flatMap((f) =>
              f.replacementSymbol ? [{ name: f.symbolName, version: f.replacementSymbol }] : []
            )
          );
          updatedText = edit.content;
          const appliedNames = new Set(edit.applied.map((a) => a.name));
          for (const f of fileFindings) if (appliedNames.has(f.symbolName)) appliedHere.push(f.id);
        } else {
          // Strict edit: the original snippet must occur exactly once and the result must
          // parse no worse than before. Anything else stays open for review.
          for (const f of fileFindings) {
            const edit = applyExactSnippetEdit(filePath, updatedText, f.originalCode, f.proposedCode);
            if (edit.ok) {
              updatedText = edit.text;
              appliedHere.push(f.id);
            }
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

  // 3. UNIVERSAL PRE-PUSH E2B GATE: Verify & Self-Heal in isolated micro-VM before touching GitHub
  const candidateFiles = Array.from(fileChangesMap.entries()).map(([path, content]) => ({
    path,
    content,
  }));

  const e2bVerification = await verifyAndSelfHealWithE2B({
    files: candidateFiles,
    repoFullName: repo.fullName,
    defaultBranch,
    githubAccessToken: ghToken,
    maxAttempts: 3,
  });

  if (!e2bVerification.ok) {
    return {
      ok: false,
      status: 422,
      verificationFailed: true,
      error:
        e2bVerification.error ||
        "E2B Sandbox verification detected compiler errors. Push halted so AI can inspect and resolve.",
      diagnostics: {
        exitCode: e2bVerification.exitCode,
        stderr: e2bVerification.stderr,
        stdout: e2bVerification.stdout,
        failedFiles: e2bVerification.failedFiles,
        suggestedAction:
          "Inspect the compiler diagnostics, update the affected files to resolve imports/syntax, test with verify_code_in_sandbox, and re-push.",
      },
    };
  }

  // Update fileChangesMap with any AI-repaired files from the self-healing loop
  for (const verifiedFile of e2bVerification.verifiedFiles) {
    fileChangesMap.set(verifiedFile.path, verifiedFile.content);
  }

  const branchSuffix = Date.now().toString().slice(-5);
  const branchName = (opts.branchName || "")
    .trim()
    .replace(/[^a-zA-Z0-9/_-]/g, "-") ||
    `graft/modernize-${repo.name.toLowerCase().replace(/[^a-z0-9]/g, "-")}-${branchSuffix}`;

  // An approved staged run reuses the description its pipeline built.
  const staged =
    !opts.prBody?.trim() && scanJobId
      ? await loadStagedPrDescription(userId, repo.id, scanJobId)
      : null;

  const prTitle =
    opts.prTitle?.trim() ||
    staged?.title ||
    `chore(modernization): update ${fileChangesMap.size} file${fileChangesMap.size === 1 ? "" : "s"}`;

  const commitMessage = opts.commitMessage?.trim() || prTitle;

  const committedFiles = Array.from(fileChangesMap.keys());

  const writeTarget = await resolvePushWriteTarget({
    upstreamFullName: repo.fullName,
    defaultBranch,
    ghHeaders,
  });

  if (!writeTarget.ok) {
    return {
      ok: false,
      status: writeTarget.status,
      error: writeTarget.error,
      reconnectRequired: writeTarget.reconnectRequired,
    };
  }

  const targetRepo = writeTarget.writeRepoFullName;
  const prHeadRef = writeTarget.prHeadPrefix
    ? `${writeTarget.prHeadPrefix}:${branchName}`
    : branchName;

  try {
    // 3. Create blobs & tree atomically on GitHub (direct repo or user's fork)
    const blobEntries = await Promise.all(
      Array.from(fileChangesMap.entries()).map(async ([path, content]) => {
        const blobRes = await fetch(`https://api.github.com/repos/${targetRepo}/git/blobs`, {
          method: "POST",
          headers: ghHeaders,
          body: JSON.stringify({ content, encoding: "utf-8" }),
          signal: AbortSignal.timeout(8000),
        });
        if (!blobRes.ok) {
          const detail = await readSafeGitHubErrorReason(blobRes, "uploading file blobs");
          throw Object.assign(new Error(detail.message), {
            status: blobRes.status,
            reconnectRequired: detail.reconnectRequired,
          });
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

    const treeRes = await fetch(`https://api.github.com/repos/${targetRepo}/git/trees`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        base_tree: baseTreeSha,
        tree: blobEntries,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!treeRes.ok) {
      const detail = await readSafeGitHubErrorReason(treeRes, "building commit tree");
      return {
        ok: false,
        status: treeRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }
    const treeJson = await treeRes.json();

    const newCommitRes = await fetch(`https://api.github.com/repos/${targetRepo}/git/commits`, {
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
      const detail = await readSafeGitHubErrorReason(newCommitRes, "creating commit");
      return {
        ok: false,
        status: newCommitRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }
    const newCommitJson = await newCommitRes.json();
    const commitSha = String(newCommitJson.sha || "");

    const createRefRes = await fetch(`https://api.github.com/repos/${targetRepo}/git/refs`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        ref: `refs/heads/${branchName}`,
        sha: commitSha,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!createRefRes.ok) {
      const detail = await readSafeGitHubErrorReason(createRefRes, "creating branch");
      return {
        ok: false,
        status: createRefRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }

    const defaultChangesList = committedFiles.map((f) => `- \`${f}\``).join("\n");
    const approvedFooter =
      (opts.source ?? "REVIEW") === "REVIEW"
        ? "*Approved in Graft Migration Studio before this pull request was opened.*"
        : "*Approved in Graft before this pull request was opened.*";
    const baseBodyText =
      opts.prBody?.trim() ||
      (staged
        ? `${staged.body}\n\n### Files in this pull request\n${defaultChangesList}\n\n---\n${approvedFooter}`
        : `## Graft Modernization Pull Request\n\n### Updated Files:\n${defaultChangesList}\n\n---\n*Created via Graft Modernization Engine.*`);

    const verificationNote = e2bVerification.badge
      ? `\n\n> 🛡️ **Verification**: ${e2bVerification.badge}`
      : "";
    const bodyText = `${baseBodyText}${verificationNote}`;

    const prRes = await fetch(`https://api.github.com/repos/${repo.fullName}/pulls`, {
      method: "POST",
      headers: ghHeaders,
      body: JSON.stringify({
        title: prTitle,
        head: prHeadRef,
        base: defaultBranch,
        body: bodyText,
      }),
      signal: AbortSignal.timeout(9000),
    });

    if (!prRes.ok) {
      const detail = await readSafeGitHubErrorReason(prRes, "opening Pull Request");
      return {
        ok: false,
        status: prRes.status,
        error: detail.message,
        reconnectRequired: detail.reconnectRequired,
      };
    }

    const prData = await prRes.json();
    const prUrl = String(prData.html_url || "");
    const prNumber = Number(prData.number || 0);

    // 4. Sync findings, scan job, PR record, and notification
    if (matchedFindingIds.length > 0) {
      // Older sweeps could save the same package twice; the PR resolves every copy.
      const appliedKeys = new Set(
        findings.filter((f) => matchedFindingIds.includes(f.id)).map(findingKey)
      );
      const resolvedIds = findings
        .filter((f) => matchedFindingIds.includes(f.id) || appliedKeys.has(findingKey(f)))
        .map((f) => f.id);
      await prisma.deprecationFinding.updateMany({
        where: {
          userId,
          repositoryId: repo.id,
          id: { in: resolvedIds },
        },
        data: { status: "PR_OPENED", resolvedAt: new Date() },
      });
    }

    await recordOpenedPullRequest({
      userId,
      repositoryId: repo.id,
      scanJobId,
      number: prNumber,
      url: prUrl,
      title: prTitle,
      branchName,
      source: opts.source ?? "REVIEW",
      filesChanged: committedFiles.length,
    });

    if (opts.notify !== false) {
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
    }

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
    const rich = err as { status?: number; reconnectRequired?: boolean; message?: string };
    if (typeof rich?.status === "number" && rich.status >= 400) {
      return {
        ok: false,
        status: rich.status,
        error: rich.message || sanitizeGitHubFailure(rich.status, "uploading file blobs"),
        reconnectRequired: rich.reconnectRequired,
      };
    }
    const code = Number(rich?.message);
    return {
      ok: false,
      status: Number.isFinite(code) && code >= 400 ? code : 502,
      error: Number.isFinite(code)
        ? sanitizeGitHubFailure(code, "uploading file blobs")
        : "Unable to push changes to GitHub right now. Please try again later.",
    };
  }
}

