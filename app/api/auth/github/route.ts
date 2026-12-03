import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
  OAUTH_STATE_MAX_AGE_SECONDS,
  createOAuthState,
} from "@/lib/auth/oauth-state";
import { getPublicAppUrl } from "@/lib/http/app-url";
import { buildGitHubAppInstallUrl } from "@/lib/github/app-install";

const CANONICAL_PARAM = "canonical";

/**
 * Starts GitHub access. A GitHub App ignores OAuth scopes: access comes from
 * the App's permissions and from the repositories it is installed on.
 *
 * - Default: user authorization (sign in, or refresh an existing connection).
 * - `?mode=install`: the App's install page, so the user picks repositories and
 *   is authorized in the same flow. Falls back to authorization when
 *   `GITHUB_APP_SLUG` is not configured.
 */
export async function GET(req: Request): Promise<NextResponse> {
  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "GitHub sign-in is not configured." },
      { status: 500 }
    );
  }

  const requestUrl = new URL(req.url);
  const appOrigin = getPublicAppUrl();
  const wantsInstall = requestUrl.searchParams.get("mode") === "install";

  // Start on the configured host so the state cookie is set where GitHub sends
  // the user back. The `canonical` flag stops a loop when a proxy rewrites req.url.
  if (
    appOrigin &&
    requestUrl.origin !== appOrigin &&
    !requestUrl.searchParams.has(CANONICAL_PARAM)
  ) {
    const canonicalStart = new URL("/api/auth/github", appOrigin);
    canonicalStart.searchParams.set(CANONICAL_PARAM, "1");
    if (wantsInstall) canonicalStart.searchParams.set("mode", "install");
    return NextResponse.redirect(canonicalStart);
  }

  const origin = appOrigin ?? requestUrl.origin;
  const redirectUri = `${origin}/api/auth/callback/github`;
  const state = createOAuthState();

  let target = wantsInstall ? buildGitHubAppInstallUrl(state) : null;
  if (!target) {
    const githubAuthUrl = new URL("https://github.com/login/oauth/authorize");
    githubAuthUrl.searchParams.set("client_id", clientId);
    githubAuthUrl.searchParams.set("redirect_uri", redirectUri);
    githubAuthUrl.searchParams.set("state", state);
    target = githubAuthUrl.toString();
  }

  const res = NextResponse.redirect(target);
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_STATE_COOKIE_PATH,
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
  });
  return res;
}
