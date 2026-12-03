import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getVerifiedSession, createSession, invalidateCachedSession, SESSION_COOKIE_NAME } from "@/lib/auth/session";
import { syncUserRepositoryWebhooks } from "@/lib/github/webhook-registrar";
import { cookies } from "next/headers";
import { logSafeError } from "@/lib/http/safe-error";
import { getPublicAppUrl } from "@/lib/http/app-url";
import { getGitHubAppInstallPageUrl, hasGitHubAppInstallation } from "@/lib/github/app-install";
import {
  OAUTH_STATE_COOKIE,
  OAUTH_STATE_COOKIE_PATH,
  isValidOAuthState,
} from "@/lib/auth/oauth-state";

/**
 * The App's install page when this user has no installation of it, else null.
 * An unknown answer (GitHub error, classic token) never forces an install.
 */
async function installPageIfNotInstalled(accessToken: string | null): Promise<string | null> {
  if (!accessToken) return null;
  const installPage = getGitHubAppInstallPageUrl();
  if (!installPage) return null;
  return (await hasGitHubAppInstallation(accessToken)) === false ? installPage : null;
}

export async function GET(req: Request): Promise<NextResponse> {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  // Must equal the origin /api/auth/github used for redirect_uri.
  const origin = getPublicAppUrl() ?? url.origin;

  // The state cookie is single-use: read it, then clear it before anything else.
  const stateCookieStore = await cookies();
  const expectedState = stateCookieStore.get(OAUTH_STATE_COOKIE)?.value;
  stateCookieStore.set(OAUTH_STATE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_STATE_COOKIE_PATH,
    maxAge: 0,
  });

  // A return from the App's install page. Its `installation_id` is untrusted
  // (GitHub's docs warn it can be spoofed) and is never used. Unless this
  // redirect already carries a code and the state this browser was given,
  // start a fresh authorization: GitHub approves it immediately for a user who
  // just installed the App, and that second callback has no installation_id,
  // so this cannot loop.
  const installationId = url.searchParams.get("installation_id");
  const hasTrustedCode =
    Boolean(code) && isValidOAuthState(expectedState, url.searchParams.get("state"));
  if (installationId && !error && !hasTrustedCode) {
    return NextResponse.redirect(new URL("/api/auth/github", origin));
  }

  if (error || !code) {
    // Log only GitHub's short error code, never the description text.
    console.error(
      `[OAuth] GitHub authorization error: ${typeof error === "string" ? error.slice(0, 64) : "missing_code"}`
    );
    return NextResponse.redirect(
      new URL(`/dashboard/connect?error=${encodeURIComponent(errorDescription || "GitHub authorization cancelled.")}`, origin)
    );
  }

  // Accept the code only when GitHub returns the state this browser was given.
  if (!isValidOAuthState(expectedState, url.searchParams.get("state"))) {
    console.error("[OAuth] GitHub callback rejected: state mismatch or expired");
    return NextResponse.redirect(
      new URL(
        `/dashboard/connect?error=${encodeURIComponent(
          "GitHub sign-in expired or did not start from Graft. Click Connect GitHub to try again."
        )}`,
        origin
      )
    );
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("[OAuth] GitHub sign-in is not configured (client ID or secret missing)");
    return NextResponse.redirect(
      new URL("/dashboard/connect?error=Missing+GitHub+credentials+in+environment", origin)
    );
  }

  try {
    // 1. Exchange code for access token
    const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: `${origin}/api/auth/callback/github`,
      }),
    });

    const tokenData = await tokenRes.json();
    let accessToken: string | null = tokenData.access_token;

    if (!accessToken) {
      // Log only GitHub's error code, never the response body.
      const ghError = typeof tokenData?.error === "string" ? tokenData.error.slice(0, 64) : "unknown";
      console.error(`[OAuth] Failed to obtain GitHub access token: ${ghError}`);
      return NextResponse.redirect(
        new URL(`/dashboard/connect?error=${encodeURIComponent("Could not retrieve a GitHub access token. Please try connecting again.")}`, origin)
      );
    }

    // 2. Fetch authenticated GitHub profile
    const userRes = await fetch("https://api.github.com/user", {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: "application/vnd.github.v3+json",
        "User-Agent": "GRAFT-Modernization-Engine",
      },
    });

    if (!userRes.ok) {
      throw new Error(`GitHub user API returned ${userRes.status}`);
    }

    const githubUser = await userRes.json();
    const stringGithubId = String(githubUser.id);

    // 3. Resolve Primary Email if not public in profile
    let primaryEmail = githubUser.email;
    if (!primaryEmail) {
      const emailsRes = await fetch("https://api.github.com/user/emails", {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          Accept: "application/vnd.github.v3+json",
          "User-Agent": "GRAFT-Modernization-Engine",
        },
      });

      if (emailsRes.ok) {
        const emails: Array<{ email: string; primary: boolean; verified: boolean }> =
          await emailsRes.json();
        const primary = emails.find((e) => e.primary && e.verified) || emails[0];
        primaryEmail = primary?.email;
      }
    }

    // 4. Attach to current session user, or login/sign up user
    const session = await getVerifiedSession();

    if (session.isAuthenticated && session.user) {
      // 1:1 Strict Guard: Check if this GitHub profile is already linked to ANOTHER Graft account
      const existingOwner = await prisma.user.findFirst({
        where: {
          OR: [
            { githubId: stringGithubId },
            { githubUsername: { equals: githubUser.login, mode: "insensitive" } },
          ],
          NOT: {
            id: session.user.id,
          },
        },
        select: {
          id: true,
          email: true,
          githubUsername: true,
        },
      });

      if (existingOwner) {
        // Drop and purge the received token immediately from memory.
        // It is NEVER saved to DB, cache, session, or logs.
        accessToken = null;
        if (tokenData && typeof tokenData === "object") {
          delete (tokenData as Record<string, unknown>).access_token;
        }

        // Mask existing email for privacy/security (e.g. m***@gmail.com)
        const maskedEmail = existingOwner.email.replace(
          /^(.)(.*)(@.*)$/,
          (_, first, mid, domain) =>
            first + "*".repeat(Math.min(Math.max(mid.length, 3), 6)) + domain
        );

        const redirectUrl = new URL("/dashboard/connect", origin);
        redirectUrl.searchParams.set("error", "github_already_connected");
        redirectUrl.searchParams.set("existing", maskedEmail);
        redirectUrl.searchParams.set("ghUser", githubUser.login);

        return NextResponse.redirect(redirectUrl);
      }

      await prisma.user.update({
        where: { id: session.user.id },
        data: {
          githubId: stringGithubId,
          githubAccessToken: accessToken,
          githubUsername: githubUser.login,
          avatarUrl: session.user.avatarUrl || githubUser.avatar_url || null,
        },
      });

      // Autonomously auto-register webhooks for all connected repositories of this user
      if (accessToken) {
        syncUserRepositoryWebhooks(session.user.id, accessToken).catch((e) =>
          logSafeError("[OAuth] Background webhook sync notice", e, "warn")
        );
      }

      // Invalidate current session cache so it refreshes with the new GitHub credentials
      const cookieStore = await cookies();
      const currentToken = cookieStore.get(SESSION_COOKIE_NAME)?.value;
      if (currentToken) {
        invalidateCachedSession(currentToken);
      }

      // Authorized but not installed: the App can't reach any repository yet,
      // so send the user to install it. A new install returns here.
      const installPage = await installPageIfNotInstalled(accessToken);
      if (installPage) return NextResponse.redirect(installPage);

      return NextResponse.redirect(new URL("/dashboard/connect?connected=true", origin));
    }

    // =========================================================================
    // Vercel-Style 3-Tier Identity Resolution for Guest Login / Signup
    // =========================================================================
    const resolvedEmail =
      primaryEmail ||
      (githubUser.email ? githubUser.email : `${githubUser.login.toLowerCase()}@users.noreply.github.com`);
    const normalizedEmail = resolvedEmail.toLowerCase().trim();

    // Priority 1: Check if an existing account matches permanent GitHub ID or username
    let user = await prisma.user.findFirst({
      where: {
        OR: [
          { githubId: stringGithubId },
          { githubUsername: { equals: githubUser.login, mode: "insensitive" } },
        ],
      },
    });

    if (user) {
      // Found the exact account previously linked to this GitHub profile!
      // Refresh githubId, access token, username, and avatar
      user = await prisma.user.update({
        where: { id: user.id },
        data: {
          githubId: stringGithubId,
          githubAccessToken: accessToken,
          githubUsername: githubUser.login,
          avatarUrl: user.avatarUrl || githubUser.avatar_url || null,
        },
      });
    } else {
      // Priority 2: Check if an existing account exists with matching email
      user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (user) {
        // Link GitHub to this existing email account
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            githubId: stringGithubId,
            githubAccessToken: accessToken,
            githubUsername: githubUser.login,
            avatarUrl: user.avatarUrl || githubUser.avatar_url || null,
          },
        });
      } else {
        // Priority 3: Only create a new account if neither GitHub ID nor email exists
        user = await prisma.user.create({
          data: {
            email: normalizedEmail,
            name: githubUser.name || githubUser.login,
            avatarUrl: githubUser.avatar_url,
            githubId: stringGithubId,
            githubUsername: githubUser.login,
            githubAccessToken: accessToken,
          },
        });
      }
    }

    // Autonomously auto-register/reconcile webhooks for all connected repositories
    if (accessToken) {
      syncUserRepositoryWebhooks(user.id, accessToken).catch((e) =>
        logSafeError("[OAuth] Background webhook sync notice", e, "warn")
      );
    }

    // Establish dual-layer session for user
    await createSession(
      user.id,
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined
    );

    const installPage = accessToken ? await installPageIfNotInstalled(accessToken) : null;
    if (installPage) return NextResponse.redirect(installPage);

    return NextResponse.redirect(new URL("/dashboard", origin));
  } catch (err: unknown) {
    // Log only the error class; raw messages can carry Prisma, host, or token details.
    console.error("GitHub OAuth callback failed:", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.redirect(
      new URL(`/dashboard/connect?error=${encodeURIComponent("GitHub sign-in failed. Please try again.")}`, origin)
    );
  }
}
