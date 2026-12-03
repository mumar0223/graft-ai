/**
 * GitHub App installation helpers (server only).
 *
 * A GitHub App can read and write only the repositories it is installed on,
 * and authorizing the App does not install it. Graft therefore authorizes
 * first (that flow always redirects back), then checks the user's App
 * installations and sends the user to the install page only when there is none.
 *
 * `GITHUB_APP_SLUG` is the name in the App's public URL
 * (`https://github.com/apps/<slug>`).
 */
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/;
const GITHUB_TIMEOUT_MS = 8000;
const MAX_INSTALLATIONS = 10;
const MAX_REPO_PAGES = 3;

export function getGitHubAppSlug(): string | null {
  const raw = process.env.GITHUB_APP_SLUG?.trim().toLowerCase();
  if (!raw || !SLUG_PATTERN.test(raw)) return null;
  return raw;
}

/** The App's install page on GitHub, or null when GITHUB_APP_SLUG is not configured. */
export function getGitHubAppInstallPageUrl(): string | null {
  const slug = getGitHubAppSlug();
  return slug ? `https://github.com/apps/${slug}/installations/new` : null;
}

function githubHeaders(token: string): Record<string, string> {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "GRAFT-Modernization-Engine",
  };
}

/**
 * Whether the user has at least one installation of this GitHub App.
 * Returns null when it cannot be determined (for example a classic OAuth
 * token, a GitHub outage, or a timeout); callers then do not force an install.
 */
export async function hasGitHubAppInstallation(token: string): Promise<boolean | null> {
  try {
    const res = await fetch("https://api.github.com/user/installations?per_page=1", {
      headers: githubHeaders(token),
      cache: "no-store",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { total_count?: number };
    return typeof data.total_count === "number" ? data.total_count > 0 : null;
  } catch {
    return null;
  }
}

export interface GitHubRepoSummary {
  id: string;
  name: string;
  fullName: string;
  private: boolean;
  htmlUrl: string;
  description: string | null;
  language: string | null;
  defaultBranch: string;
  updatedAt: string;
  pushedAt: string | null;
}

interface RawGitHubRepo {
  id: number | string;
  name: string;
  full_name: string;
  private: boolean;
  html_url: string;
  description?: string | null;
  language?: string | null;
  default_branch?: string | null;
  updated_at: string;
  pushed_at?: string | null;
}

function toSummary(r: RawGitHubRepo): GitHubRepoSummary {
  return {
    id: String(r.id),
    name: r.name,
    fullName: r.full_name,
    private: Boolean(r.private),
    htmlUrl: r.html_url,
    description: r.description ?? null,
    language: r.language ?? null,
    defaultBranch: r.default_branch || "main",
    updatedAt: r.updated_at,
    pushedAt: r.pushed_at ?? null,
  };
}

export type GitHubRepoListResult =
  | { ok: true; source: "installations"; installed: boolean; repositories: GitHubRepoSummary[] }
  | { ok: true; source: "user_repos"; installed: null; repositories: GitHubRepoSummary[] }
  | { ok: false; status: number };

/**
 * Repositories Graft can actually work on for this user.
 *
 * For a GitHub App user token this is the repositories inside the user's App
 * installations, so every listed repository can also be pushed to. When the
 * installations endpoint is unavailable (a classic OAuth token), it falls back
 * to `/user/repos`. A 401 is returned as `{ ok: false, status: 401 }` so the
 * caller can clear a revoked token.
 */
export async function listGitHubReposForUser(token: string): Promise<GitHubRepoListResult> {
  const headers = githubHeaders(token);
  try {
    const instRes = await fetch(
      `https://api.github.com/user/installations?per_page=${MAX_INSTALLATIONS}`,
      { headers, cache: "no-store", signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) }
    );
    if (instRes.status === 401) return { ok: false, status: 401 };

    if (instRes.ok) {
      const inst = (await instRes.json()) as { installations?: Array<{ id: number }> };
      const installations = (inst.installations ?? []).slice(0, MAX_INSTALLATIONS);
      const byFullName = new Map<string, GitHubRepoSummary>();

      for (const installation of installations) {
        for (let page = 1; page <= MAX_REPO_PAGES; page++) {
          const repoRes = await fetch(
            `https://api.github.com/user/installations/${installation.id}/repositories?per_page=100&page=${page}`,
            { headers, cache: "no-store", signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS) }
          );
          if (repoRes.status === 401) return { ok: false, status: 401 };
          if (!repoRes.ok) break;
          const data = (await repoRes.json()) as { repositories?: RawGitHubRepo[] };
          const repos = data.repositories ?? [];
          for (const r of repos) byFullName.set(r.full_name, toSummary(r));
          if (repos.length < 100) break;
        }
      }

      const repositories = Array.from(byFullName.values()).sort((a, b) =>
        b.updatedAt.localeCompare(a.updatedAt)
      );
      return {
        ok: true,
        source: "installations",
        installed: installations.length > 0,
        repositories,
      };
    }

    // Classic OAuth tokens cannot list App installations; list the user's repositories.
    const res = await fetch("https://api.github.com/user/repos?sort=updated&per_page=100&type=all", {
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!res.ok) return { ok: false, status: res.status };
    const repos = (await res.json()) as RawGitHubRepo[];
    return { ok: true, source: "user_repos", installed: null, repositories: repos.map(toSummary) };
  } catch {
    return { ok: false, status: 502 };
  }
}
