/**
 * GitHub App install link. A GitHub App can read and write only the
 * repositories it is installed on, and authorizing the App does not install
 * it. Graft's Connect GitHub flow therefore starts on the install page, where
 * the user picks repositories; with "Request user authorization (OAuth) during
 * installation" enabled on the App, GitHub then authorizes the user in the
 * same flow.
 *
 * `GITHUB_APP_SLUG` is the name in the App's public URL
 * (`https://github.com/apps/<slug>`). When it is unset, callers fall back to
 * the plain authorization flow.
 */
const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/;

export function getGitHubAppSlug(): string | null {
  const raw = process.env.GITHUB_APP_SLUG?.trim().toLowerCase();
  if (!raw || !SLUG_PATTERN.test(raw)) return null;
  return raw;
}

/** Install page for the configured App, carrying the one-time sign-in state. */
export function buildGitHubAppInstallUrl(state: string): string | null {
  const slug = getGitHubAppSlug();
  if (!slug) return null;
  const url = new URL(`https://github.com/apps/${slug}/installations/new`);
  url.searchParams.set("state", state);
  return url.toString();
}

/** Start route that sends the user through the install page. */
export const GITHUB_INSTALL_START_PATH = "/api/auth/github?mode=install";
