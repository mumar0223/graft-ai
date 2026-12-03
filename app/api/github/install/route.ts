import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { getGitHubAppInstallPageUrl } from "@/lib/github/app-install";
import { getPublicAppUrl } from "@/lib/http/app-url";

/**
 * Sends a signed-in user to the Graft GitHub App's install page, where they
 * install the App or add repositories to an existing install. A brand-new
 * install returns to /api/auth/callback/github; the Configure page of an
 * existing install does not redirect, so the user comes back to Graft and
 * refreshes the repository list.
 */
export async function GET(req: Request): Promise<NextResponse> {
  const origin = getPublicAppUrl() ?? new URL(req.url).origin;
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.redirect(new URL("/login", origin));
  }

  const installUrl = getGitHubAppInstallPageUrl();
  if (!installUrl) {
    return NextResponse.redirect(new URL("/dashboard/connect/import", origin));
  }
  return NextResponse.redirect(installUrl);
}
