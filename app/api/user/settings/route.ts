import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

const DEFAULT_SETTINGS = {
  themeMode: "dark",
  colorAccent: "crimson",
  isolatedContainer: true,
  autoOpenPRs: false,
  strictTypeScript: true,
};

export async function GET() {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { settings: true },
  });

  const userSettings = (user?.settings as Record<string, any>) || {};

  return NextResponse.json({
    settings: {
      ...DEFAULT_SETTINGS,
      ...userSettings,
    },
  });
}

export async function PATCH(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { settings: true },
    });

    const currentSettings = (user?.settings as Record<string, any>) || DEFAULT_SETTINGS;

    // Merge incoming changes
    const updatedSettings = {
      ...currentSettings,
      ...(typeof body.themeMode === "string" ? { themeMode: body.themeMode } : {}),
      ...(typeof body.colorAccent === "string" ? { colorAccent: body.colorAccent } : {}),
      ...(typeof body.isolatedContainer === "boolean" ? { isolatedContainer: body.isolatedContainer } : {}),
      ...(typeof body.autoOpenPRs === "boolean" ? { autoOpenPRs: body.autoOpenPRs } : {}),
      ...(typeof body.strictTypeScript === "boolean" ? { strictTypeScript: body.strictTypeScript } : {}),
    };

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        settings: updatedSettings,
      },
    });

    return NextResponse.json({ success: true, settings: updatedSettings });
  } catch (error: any) {
    console.error("Settings update error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to persist settings" },
      { status: 500 }
    );
  }
}

