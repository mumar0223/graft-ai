import { prisma } from "@/lib/prisma";
import { pushGitHubMigrationPr } from "@/lib/github/push-pr";
import {
  analyzeRepositorySecuritySnapshot,
  applySecurityFixesWithPreCheck,
  type AnalyzedPackageSecurity,
} from "@/lib/security/vulnerability-advisor";
import {
  isPrConfirmationCard,
  isSafeGitHubUrl,
  parseInteractiveUi,
  type GithubPushPlan,
  type GithubPushPlanFile,
  type PrConfirmationCard,
  type PrConfirmationDecision,
  type PrConfirmationPlan,
  type PrConfirmationResult,
  type SecurityFixPlan,
  type SecurityFixTarget,
} from "./pr-confirmation-types";

export const PR_CARD_MAX_FILES = 12;
export const PR_CARD_MAX_TOTAL_BYTES = 400_000;
const MAX_DIAGNOSTIC_CHARS = 1500;
const GITHUB_TIMEOUT_MS = 8000;

type PlanResult<T> =
  | { ok: true; plan: T }
  | { ok: false; message: string; alreadyFixed?: boolean };

function ghHeaders(token: string): Record<string, string> {
  return {
    "User-Agent": "graft-pr-approval",
    Accept: "application/vnd.github.v3+json",
    Authorization: `Bearer ${token}`,
  };
}

/** Normalizes a repository-relative path and rejects traversal or absolute paths. */
function normalizeRepoPath(raw: string): string | null {
  if (!raw || raw.length > 512 || /[\u0000-\u001f]/.test(raw)) return null;
  const unified = raw.replace(/\\/g, "/").trim();
  if (/^[a-zA-Z]:/.test(unified) || unified.startsWith("~")) return null;
  const segments = unified.split("/").filter((s) => s !== "" && s !== ".");
  if (segments.length === 0 || segments.some((s) => s === "..")) return null;
  return segments.join("/");
}

function encodeRepoPath(path: string): string {
  return path.split("/").map((seg) => encodeURIComponent(seg)).join("/");
}

/**
 * Reads the blob SHA for each path on the base branch. A 404 means the file
 * does not exist yet. Any other failure returns null for the whole call.
 */
async function fetchBaseBlobShas(opts: {
  token: string;
  fullName: string;
  branch: string;
  paths: string[];
}): Promise<Map<string, string | null> | null> {
  const results = await Promise.all(
    opts.paths.map(async (path) => {
      try {
        const res = await fetch(
          `https://api.github.com/repos/${opts.fullName}/contents/${encodeRepoPath(path)}?ref=${encodeURIComponent(opts.branch)}`,
          { headers: ghHeaders(opts.token), signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) },
        );
        if (res.status === 404) return [path, null] as const;
        if (!res.ok) return null;
        const json = (await res.json()) as { sha?: unknown; type?: unknown };
        if (json.type !== "file" || typeof json.sha !== "string") return null;
        return [path, json.sha] as const;
      } catch {
        return null;
      }
    }),
  );
  if (results.some((r) => r === null)) return null;
  return new Map(results as Array<readonly [string, string | null]>);
}

async function findOwnedRepository(userId: string, opts: { repositoryId?: string; repositoryName?: string }) {
  const repos = await prisma.repository.findMany({
    where: { userId },
    select: {
      id: true,
      name: true,
      fullName: true,
      defaultBranch: true,
      user: { select: { githubAccessToken: true } },
    },
    orderBy: { updatedAt: "desc" },
  });
  if (opts.repositoryId) {
    const byId = repos.find((r) => r.id === opts.repositoryId);
    if (byId) return byId;
  }
  const needle = opts.repositoryName?.trim().toLowerCase();
  if (needle) {
    return (
      repos.find((r) => r.fullName.toLowerCase() === needle) ??
      repos.find((r) => r.name.toLowerCase() === needle) ??
      repos.find((r) => r.fullName.toLowerCase().includes(needle)) ??
      null
    );
  }
  return repos.length === 1 ? repos[0] : null;
}

export function createPrConfirmationCard(toolId: string, plan: PrConfirmationPlan): PrConfirmationCard {
  return { type: "pr_confirmation", toolId, status: "pending", createdAt: new Date().toISOString(), data: plan };
}

export function parsePrConfirmationCard(raw: unknown): PrConfirmationCard | null {
  const parsed = parseInteractiveUi(raw);
  return isPrConfirmationCard(parsed) ? parsed : null;
}

/** Builds the preview for a security fix card. Nothing is written to GitHub. */
export async function buildSecurityFixPlan(opts: {
  userId: string;
  repositoryId?: string;
  repoName?: string;
  packageName?: string;
}): Promise<PlanResult<SecurityFixPlan>> {
  const repo = await findOwnedRepository(opts.userId, {
    repositoryId: opts.repositoryId,
    repositoryName: opts.repoName,
  });
  if (!repo) return { ok: false, message: "Target repository not found. Specify which connected repository to fix." };

  const report = await prisma.vulnerabilityReport.findFirst({
    where: { repositoryId: repo.id, userId: opts.userId },
    select: { packages: true },
  });
  let packages: AnalyzedPackageSecurity[] = Array.isArray(report?.packages)
    ? (report.packages as unknown as AnalyzedPackageSecurity[])
    : [];
  if (packages.length === 0) {
    // No persisted audit yet: run a fresh one (without news) for the preview only.
    const audit = await analyzeRepositorySecuritySnapshot({
      userId: opts.userId,
      repositoryId: repo.id,
      includeNewsSearch: false,
    });
    packages = audit.packages;
  }

  const needle = opts.packageName?.trim().toLowerCase();
  const targets: SecurityFixTarget[] = packages
    .filter(
      (p) =>
        (p.action === "UPGRADE" || p.action === "DOWNGRADE") &&
        Boolean(p.recommendedVersion) &&
        (!needle || p.name.toLowerCase() === needle),
    )
    .slice(0, 25)
    .map((p) => ({
      name: p.name,
      action: p.action as "UPGRADE" | "DOWNGRADE",
      currentVersion: p.currentVersion || null,
      recommendedVersion: p.recommendedVersion as string,
      severity: p.highestSeverity,
    }));

  if (targets.length === 0) {
    return {
      ok: false,
      alreadyFixed: true,
      message: needle
        ? `'${opts.packageName}' has no actionable upgrade or downgrade in the latest audit.`
        : "The latest audit has no actionable upgrades or downgrades for this repository.",
    };
  }

  return {
    ok: true,
    plan: {
      kind: "security_fix",
      repositoryId: repo.id,
      repositoryFullName: repo.fullName,
      baseBranch: repo.defaultBranch || "main",
      packageName: opts.packageName?.trim() || undefined,
      targets,
    },
  };
}

/** Builds the preview for a general push card and records base-file SHAs. */
export async function buildGithubPushPlan(opts: {
  userId: string;
  repositoryName: string;
  prTitle?: string;
  prBody?: string;
  commitMessage?: string;
  branchName?: string;
  files?: Array<{ path: string; content: string }>;
}): Promise<PlanResult<GithubPushPlan>> {
  const repo = await findOwnedRepository(opts.userId, { repositoryName: opts.repositoryName });
  if (!repo) return { ok: false, message: "Target repository not found." };
  const token = repo.user?.githubAccessToken;
  if (!token) return { ok: false, message: "No GitHub access token found for this account. Reconnect GitHub first." };
  const baseBranch = repo.defaultBranch || "main";

  const common = {
    kind: "github_push" as const,
    repositoryId: repo.id,
    repositoryFullName: repo.fullName,
    baseBranch,
    prTitle: opts.prTitle?.slice(0, 200),
    prBody: opts.prBody?.slice(0, 8000),
    commitMessage: opts.commitMessage?.slice(0, 500),
    branchName: opts.branchName?.slice(0, 120),
  };

  if (!opts.files || opts.files.length === 0) {
    // Staged-patch mode: the push engine applies findings to the live base files at
    // approval time, so the preview lists files without recording SHAs.
    const findings = await prisma.deprecationFinding.findMany({
      where: { repositoryId: repo.id, userId: opts.userId, status: { in: ["PATCHED", "PENDING"] } },
      select: { filePath: true, proposedCode: true },
      take: 25,
    });
    const paths = Array.from(
      new Set(findings.filter((f) => f.proposedCode).map((f) => normalizeRepoPath(f.filePath)).filter((p): p is string => Boolean(p))),
    ).slice(0, PR_CARD_MAX_FILES);
    if (paths.length === 0) {
      return { ok: false, message: "There are no staged patches and no files were supplied. Prepare file changes first." };
    }
    return {
      ok: true,
      plan: {
        ...common,
        usesStagedPatches: true,
        files: paths.map((path) => ({ path, baseSha: null, status: "modified" as const, bytes: 0 })),
      },
    };
  }

  if (opts.files.length > PR_CARD_MAX_FILES) {
    return { ok: false, message: `A single approval card can hold at most ${PR_CARD_MAX_FILES} files. Split the change.` };
  }
  const normalized: Array<{ path: string; content: string }> = [];
  const seen = new Set<string>();
  let totalBytes = 0;
  for (const f of opts.files) {
    const path = normalizeRepoPath(f.path);
    if (!path) return { ok: false, message: `Rejected unsafe file path: ${String(f.path).slice(0, 80)}` };
    if (seen.has(path)) continue;
    seen.add(path);
    totalBytes += Buffer.byteLength(f.content ?? "", "utf8");
    normalized.push({ path, content: f.content ?? "" });
  }
  if (totalBytes > PR_CARD_MAX_TOTAL_BYTES) {
    return { ok: false, message: "The proposed change is too large for one approval card. Split it into smaller PRs." };
  }

  const shas = await fetchBaseBlobShas({
    token,
    fullName: repo.fullName,
    branch: baseBranch,
    paths: normalized.map((f) => f.path),
  });
  if (!shas) {
    return { ok: false, message: "Could not read the current file state from GitHub. Try again shortly." };
  }

  const files: GithubPushPlanFile[] = normalized.map((f) => {
    const baseSha = shas.get(f.path) ?? null;
    return {
      path: f.path,
      content: f.content,
      baseSha,
      status: baseSha ? "modified" : "added",
      bytes: Buffer.byteLength(f.content, "utf8"),
    };
  });

  return { ok: true, plan: { ...common, usesStagedPatches: false, files } };
}

function capDiagnostics(d?: { exitCode?: number; stderr?: string; failedFiles?: string[] }) {
  if (!d) return undefined;
  return {
    exitCode: d.exitCode,
    stderr: d.stderr ? d.stderr.slice(0, MAX_DIAGNOSTIC_CHARS) : undefined,
    failedFiles: d.failedFiles?.slice(0, 20),
  };
}

/**
 * Runs the user's decision on the server. The model never reaches this code
 * path: only a verified click on a pending card does.
 */
export async function executePrConfirmation(opts: {
  userId: string;
  card: PrConfirmationCard;
  decision: PrConfirmationDecision;
}): Promise<PrConfirmationResult> {
  const decidedAt = new Date().toISOString();
  if (opts.decision === "reject") {
    return { outcome: "declined", message: "Declined. Nothing was written to GitHub.", decidedAt };
  }

  const plan = opts.card.data;
  try {
    if (plan.kind === "security_fix") {
      const res = await applySecurityFixesWithPreCheck({
        userId: opts.userId,
        repositoryId: plan.repositoryId,
        packageName: plan.packageName,
      });
      if (res.ok) {
        return {
          outcome: "opened",
          message: `Opened PR #${res.prNumber} on branch ${res.branchName}.`,
          prUrl: isSafeGitHubUrl(res.prUrl) ? res.prUrl : undefined,
          prNumber: res.prNumber,
          branchName: res.branchName,
          committedFiles: res.committedFiles,
          decidedAt,
        };
      }
      if (res.alreadyFixed) {
        return {
          outcome: "no_longer_needed",
          message: res.error,
          prUrl: isSafeGitHubUrl(res.existingPrUrl) ? res.existingPrUrl : undefined,
          decidedAt,
        };
      }
      return {
        outcome: "failed",
        message: res.error,
        reconnectRequired: res.reconnectRequired,
        verificationFailed: Boolean(res.verificationFailed),
        diagnostics: capDiagnostics(res.diagnostics),
        decidedAt,
      };
    }

    // General push: refuse if the base branch changed any file since the card was made.
    if (!plan.usesStagedPatches) {
      const repo = await prisma.repository.findFirst({
        where: { id: plan.repositoryId, userId: opts.userId },
        select: { fullName: true, defaultBranch: true, user: { select: { githubAccessToken: true } } },
      });
      const token = repo?.user?.githubAccessToken;
      if (!repo || !token) {
        return { outcome: "failed", message: "Repository or GitHub connection is no longer available.", reconnectRequired: !token, decidedAt };
      }
      const current = await fetchBaseBlobShas({
        token,
        fullName: repo.fullName,
        branch: repo.defaultBranch || plan.baseBranch,
        paths: plan.files.map((f) => f.path),
      });
      if (!current) {
        return { outcome: "failed", message: "Could not re-check the base branch on GitHub. Try again shortly.", decidedAt };
      }
      const changedFiles = plan.files.filter((f) => (current.get(f.path) ?? null) !== f.baseSha).map((f) => f.path);
      if (changedFiles.length > 0) {
        return {
          outcome: "outdated",
          message: `The default branch changed ${changedFiles.length} of these files since this card was created. Nothing was written.`,
          changedFiles,
          decidedAt,
        };
      }
    }

    const res = await pushGitHubMigrationPr({
      userId: opts.userId,
      repositoryId: plan.repositoryId,
      prTitle: plan.prTitle,
      prBody: plan.prBody,
      commitMessage: plan.commitMessage,
      branchName: plan.branchName,
      files: plan.usesStagedPatches
        ? undefined
        : plan.files.map((f) => ({ path: f.path, content: f.content ?? "" })),
      source: "AGENT_STUDIO",
    });
    if (res.ok) {
      return {
        outcome: "opened",
        message: `Opened PR #${res.prNumber} on branch ${res.branchName}.`,
        prUrl: isSafeGitHubUrl(res.prUrl) ? res.prUrl : undefined,
        prNumber: res.prNumber,
        branchName: res.branchName,
        committedFiles: res.committedFiles,
        decidedAt,
      };
    }
    return {
      outcome: "failed",
      message: res.error,
      reconnectRequired: res.reconnectRequired,
      verificationFailed: Boolean(res.verificationFailed),
      diagnostics: capDiagnostics(res.diagnostics),
      decidedAt,
    };
  } catch {
    return { outcome: "failed", message: "Unable to open the Pull Request right now. Please try again later.", decidedAt };
  }
}

/** Short, model-safe summary of a plan for tool results and continuation prompts. */
export function describePlan(plan: PrConfirmationPlan): string {
  if (plan.kind === "security_fix") {
    const list = plan.targets
      .slice(0, 8)
      .map((t) => `${t.name} ${t.currentVersion ?? "?"} -> ${t.recommendedVersion} (${t.action}, ${t.severity})`)
      .join("; ");
    return `security fix for ${plan.repositoryFullName}: ${list}${plan.targets.length > 8 ? "; ..." : ""}`;
  }
  const list = plan.files.slice(0, 8).map((f) => `${f.path} (${f.status})`).join(", ");
  return `push to ${plan.repositoryFullName}${plan.prTitle ? ` titled "${plan.prTitle}"` : ""}: ${list}`;
}

/** Server-written tool response the model receives after a click. */
export function buildPrContinuationPrompt(card: PrConfirmationCard, result: PrConfirmationResult): string {
  const subject = describePlan(card.data);
  const header = "[Tool Response] Pull request approval card answered by the user.";
  switch (result.outcome) {
    case "opened":
      return `${header} APPROVED. Graft opened PR #${result.prNumber ?? "?"} on branch ${result.branchName ?? "?"}${
        result.prUrl ? ` (${result.prUrl})` : ""
      } for the ${subject}. Confirm this briefly to the user with the PR link and suggest next steps. Do not call apply_security_fix_pr or push_to_github_pr again for this change.`;
    case "declined":
      return `${header} DECLINED. Nothing was written to GitHub for the ${subject}. Acknowledge briefly and ask whether they want a different change. Do not create another approval card unless the user asks.`;
    case "no_longer_needed":
      return `${header} APPROVED, but the live re-check found nothing left to fix: ${result.message}${
        result.prUrl ? ` Existing PR: ${result.prUrl}` : ""
      } Nothing new was written. Tell the user briefly.`;
    case "outdated":
      return `${header} APPROVED, but the default branch changed these files after the card was created: ${(
        result.changedFiles ?? []
      ).join(", ")}. Nothing was written. Offer to re-read those files with read_repo_file and prepare a fresh change.`;
    case "failed":
      return `${header} APPROVED, but opening the PR failed: ${result.message}${
        result.verificationFailed && result.diagnostics?.stderr
          ? `\nSandbox diagnostics (exit ${result.diagnostics.exitCode ?? "?"}):\n${result.diagnostics.stderr}\nRepair the affected files, check them with verify_code_in_sandbox, then call push_to_github_pr to prepare a new approval card.`
          : ""
      }${result.reconnectRequired ? "\nThe user must reconnect GitHub from Connect Repos." : ""} Explain this to the user clearly. Nothing was written.`;
  }
}
