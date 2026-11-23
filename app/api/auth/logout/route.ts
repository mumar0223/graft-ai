import { NextResponse } from "next/server";
import { destroySession } from "@/lib/auth/session";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST() {
  try {
    await destroySession();
    return NextResponse.json({ success: true, message: "Logged out successfully." });
  } catch (error) {
    logSafeError("Logout error", error);
    return NextResponse.json(
      { error: "Internal server error during logout." },
      { status: 500 }
    );
  }
}
