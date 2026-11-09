import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getVerifiedSession, createSession } from "@/lib/auth/session";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get("code");
  const error = url.searchParams.get("error");
  const errorDescription = url.searchParams.get("error_description");

  const origin = url.origin;

  if (error || !code) {
    console.error("GitHub OAuth Error:", error, errorDescription);
    return NextResponse.redirect(
      new URL(`/dashboard/connect?error=${encodeURIComponent(errorDescription || "GitHub authorization cancelled.")}`, origin)
    );
  }

  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;

  if (!clientId || !clientSecret) {
    console.error("Missing GITHUB_CLIENT_ID or GITHUB_CLIENT_SECRET in .env");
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
    const accessToken = tokenData.access_token;

    if (!accessToken) {
      console.error("Failed to obtain GitHub access token:", tokenData);
      return NextResponse.redirect(
        new URL(`/dashboard/connect?error=${encodeURIComponent(tokenData.error_description || "Could not retrieve GitHub access token.")}`, origin)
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

    // 4. Attach to current session user, or login/link user
    const session = await getVerifiedSession();

    if (session.isAuthenticated && session.user) {
      // User is already logged in: link GitHub to their existing account
      await prisma.user.update({
        where: { id: session.user.id },
        data: {
          githubAccessToken: accessToken,
          githubUsername: githubUser.login,
          avatarUrl: session.user.avatarUrl || githubUser.avatar_url || null,
        },
      });
    } else if (primaryEmail) {
      // User is logging in via GitHub directly
      const normalizedEmail = primaryEmail.toLowerCase().trim();
      let user = await prisma.user.findUnique({
        where: { email: normalizedEmail },
      });

      if (user) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: {
            githubAccessToken: accessToken,
            githubUsername: githubUser.login,
            avatarUrl: user.avatarUrl || githubUser.avatar_url || null,
          },
        });
      } else {
        user = await prisma.user.create({
          data: {
            email: normalizedEmail,
            name: githubUser.name || githubUser.login,
            avatarUrl: githubUser.avatar_url,
            githubUsername: githubUser.login,
            githubAccessToken: accessToken,
          },
        });
      }

      // Create session for user
      await createSession(
        user.id,
        req.headers.get("x-forwarded-for") || undefined,
        req.headers.get("user-agent") || undefined
      );
    }

    return NextResponse.redirect(new URL("/dashboard/connect?connected=true", origin));
  } catch (err: any) {
    console.error("GitHub Callback Exception:", err);
    return NextResponse.redirect(
      new URL(`/dashboard/connect?error=${encodeURIComponent(err.message || "OAuth exchange failed")}`, origin)
    );
  }
}

