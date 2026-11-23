import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { getDashboardCockpitData } from "@/lib/dashboard/cockpit-data";
import { logSafeError } from "@/lib/http/safe-error";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const data = await getDashboardCockpitData(session.user.id);
    return NextResponse.json(data);
  } catch (err) {
    logSafeError("[Dashboard API] Failed to load telemetry", err);
    return NextResponse.json(
      { error: "Failed to load dashboard telemetry." },
      { status: 500 }
    );
  }
}

