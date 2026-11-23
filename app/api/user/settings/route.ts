import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/http/safe-error";

const DEFAULT_SETTINGS = {
  isolatedContainer: true,
  autoOpenPRs: false,
  strictInvariants: true,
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
      strictInvariants:
        userSettings.strictInvariants ?? userSettings.strictTypeScript ?? DEFAULT_SETTINGS.strictInvariants,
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
    const strictInvariants =
      typeof body.strictInvariants === "boolean"
        ? body.strictInvariants
        : typeof body.strictTypeScript === "boolean"
          ? body.strictTypeScript
          : undefined;

    // Merge incoming changes (clean operational settings only)
    const updatedSettings: Record<string, any> = {
      ...currentSettings,
      ...(typeof body.isolatedContainer === "boolean" ? { isolatedContainer: body.isolatedContainer } : {}),
      ...(typeof body.autoOpenPRs === "boolean" ? { autoOpenPRs: body.autoOpenPRs } : {}),
      ...(strictInvariants !== undefined ? { strictInvariants, strictTypeScript: strictInvariants } : {}),
    };

    // Remove obsolete ghost fields if present
    delete updatedSettings.themeMode;
    delete updatedSettings.colorAccent;

    await prisma.user.update({
      where: { id: session.user.id },
      data: {
        settings: updatedSettings,
      },
    });

    return NextResponse.json({ success: true, settings: updatedSettings });
  } catch (error: unknown) {
    logSafeError("Settings update error", error);
    return NextResponse.json(
      { error: "Failed to persist settings" },
      { status: 500 }
    );
  }
}

