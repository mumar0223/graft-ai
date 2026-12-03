import { NextResponse } from "next/server";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
  OAUTH_STATE_MAX_AGE_SECONDS,
  createOAuthState,
} from "@/lib/auth/oauth-state";
import { getPublicAppUrl } from "@/lib/http/app-url";

const CANONICAL_PARAM = "canonical";

/**
 * Starts GitHub App user authorization. This flow always redirects back to
 * the callback, which then checks the user's App installations and sends them
 * to the install page only when they have none. (Starting on the install page
 * dead-ends for users who already have the App installed: GitHub shows the
 * Configure page and does not redirect back.)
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

  // Start on the configured host so the state cookie is set where GitHub sends
  // the user back. The `canonical` flag stops a loop when a proxy rewrites req.url.
  if (
    appOrigin &&
    requestUrl.origin !== appOrigin &&
    !requestUrl.searchParams.has(CANONICAL_PARAM)
  ) {
    const canonicalStart = new URL("/api/auth/github", appOrigin);
    canonicalStart.searchParams.set(CANONICAL_PARAM, "1");
    return NextResponse.redirect(canonicalStart);
  }

  const origin = appOrigin ?? requestUrl.origin;
  const redirectUri = `${origin}/api/auth/callback/github`;
  const state = createOAuthState();

  const githubAuthUrl = new URL("https://github.com/login/oauth/authorize");
  githubAuthUrl.searchParams.set("client_id", clientId);
  githubAuthUrl.searchParams.set("redirect_uri", redirectUri);
  githubAuthUrl.searchParams.set("state", state);

  const res = NextResponse.redirect(githubAuthUrl.toString());
  res.cookies.set(OAUTH_STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_STATE_COOKIE_PATH,
    maxAge: OAUTH_STATE_MAX_AGE_SECONDS,
  });
  return res;
}
