import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { toClientSession } from "@/lib/auth/client-user";

export const dynamic = "force-dynamic";

/**
 * Sanitized session snapshot for useSession(). Never returns the session row
 * (which holds the HTTP-only session token) or server-only user fields.
 */
export async function GET() {
  const session = await getVerifiedSession();
  return NextResponse.json(toClientSession(session), {
    headers: { "Cache-Control": "no-store" },
  });
}
