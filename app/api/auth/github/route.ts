import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";

export async function GET(req: Request) {
  const session = await getVerifiedSession();

  const clientId = process.env.GITHUB_CLIENT_ID;
  if (!clientId) {
    return NextResponse.json(
      { error: "GITHUB_CLIENT_ID is not configured in .env." },
      { status: 500 }
    );
  }

  const origin = new URL(req.url).origin;
  const redirectUri = `${origin}/api/auth/callback/github`;

  // Standard GitHub OAuth Authorization URL
  const githubAuthUrl = new URL("https://github.com/login/oauth/authorize");
  githubAuthUrl.searchParams.set("client_id", clientId);
  githubAuthUrl.searchParams.set("redirect_uri", redirectUri);
  githubAuthUrl.searchParams.set("scope", "repo,read:user,user:email");
  // Pass user ID if linking existing account, otherwise pass "login" for guest signin/signup
  githubAuthUrl.searchParams.set(
    "state",
    session.isAuthenticated && session.user ? session.user.id : "login"
  );

  return NextResponse.redirect(githubAuthUrl.toString());
}

