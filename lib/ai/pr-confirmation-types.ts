/**
 * Shared, import-safe types for the in-chat Pull Request approval card.
 * Used by Agent Studio and the Sidebar Archaeologist (server and client).
 */

export type PrConfirmationDecision = "approve" | "reject";

export type PrConfirmationOutcome =
  | "opened"
  | "declined"
  | "no_longer_needed"
  | "outdated"
  | "failed";

export interface SecurityFixTarget {
  name: string;
  action: "UPGRADE" | "DOWNGRADE";
  currentVersion: string | null;
  recommendedVersion: string;
  severity: string;
}

export interface SecurityFixPlan {
  kind: "security_fix";
  repositoryId: string;
  repositoryFullName: string;
  baseBranch: string;
  packageName?: string;
  targets: SecurityFixTarget[];
}

export interface GithubPushPlanFile {
  path: string;
  /** Present only in the server-side copy; stripped before reaching the browser. */
  content?: string;
  /** Blob SHA on the base branch when the card was created; null for new files. */
  baseSha: string | null;
  status: "modified" | "added";
  bytes: number;
}

export interface GithubPushPlan {
  kind: "github_push";
  repositoryId: string;
  repositoryFullName: string;
  baseBranch: string;
  prTitle?: string;
  prBody?: string;
  commitMessage?: string;
  branchName?: string;
  /** True when the PR is built from staged DB findings instead of supplied files. */
  usesStagedPatches: boolean;
  files: GithubPushPlanFile[];
}

export type PrConfirmationPlan = SecurityFixPlan | GithubPushPlan;

export interface PrConfirmationResult {
  outcome: PrConfirmationOutcome;
  message: string;
  prUrl?: string;
  prNumber?: number;
  branchName?: string;
  committedFiles?: string[];
  changedFiles?: string[];
  reconnectRequired?: boolean;
  verificationFailed?: boolean;
  diagnostics?: { exitCode?: number; stderr?: string; failedFiles?: string[] };
  decidedAt: string;
}

export interface PrConfirmationCard {
  type: "pr_confirmation";
  /** Card ID; the client must echo it back to approve or cancel. */
  toolId: string;
  status: "pending" | "processing" | "submitted";
  createdAt: string;
  data: PrConfirmationPlan;
  selected?: { decision: PrConfirmationDecision };
  result?: PrConfirmationResult;
}

/** Continuation payload the client sends when a button is clicked. */
export interface PrConfirmationToolResponse {
  type: "pr_confirmation";
  cardId: string;
  decision: PrConfirmationDecision;
}

export function parseInteractiveUi(raw: unknown): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const value = typeof raw === "string" ? JSON.parse(raw) : raw;
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export function isPrConfirmationCard(value: unknown): value is PrConfirmationCard {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<PrConfirmationCard>;
  return (
    v.type === "pr_confirmation" &&
    typeof v.toolId === "string" &&
    (v.status === "pending" || v.status === "processing" || v.status === "submitted") &&
    Boolean(v.data) &&
    (v.data?.kind === "security_fix" || v.data?.kind === "github_push")
  );
}

export function isPrConfirmationToolResponse(value: unknown): value is PrConfirmationToolResponse {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<PrConfirmationToolResponse>;
  return (
    v.type === "pr_confirmation" &&
    typeof v.cardId === "string" &&
    v.cardId.length > 0 &&
    v.cardId.length <= 120 &&
    (v.decision === "approve" || v.decision === "reject")
  );
}

/**
 * Removes file contents from a PR card before it is sent to the browser. The
 * full copy stays in PostgreSQL; the client only needs paths and sizes.
 */
export function redactInteractiveUiForClient<T>(ui: T): T {
  if (!isPrConfirmationCard(ui)) return ui;
  if (ui.data.kind !== "github_push") return ui;
  return {
    ...ui,
    data: {
      ...ui.data,
      files: ui.data.files.map((f) => ({
        path: f.path,
        baseSha: f.baseSha,
        status: f.status,
        bytes: f.bytes,
      })),
    },
  } as T;
}

/** Only GitHub HTTPS links may be rendered from a card result. */
export function isSafeGitHubUrl(url: unknown): url is string {
  if (typeof url !== "string") return false;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "github.com";
  } catch {
    return false;
  }
}
