import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { removeRepositoryWebhook } from "@/lib/github/webhook-registrar";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const {
      scanEnabled,
      scanFrequency,
      scanHour,
      scanMinute,
      scanSecond,
      scanAmPm,
      scanDayOfWeek,
      scanDayOfMonth,
      autoPauseAfterRun,
    } = body;

    // Strict user-centric verification: only update if repository belongs to session user
    const existing = await prisma.repository.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Repository not found or access denied." },
        { status: 404 }
      );
    }

    const updated = await prisma.repository.update({
      where: { id: existing.id },
      data: {
        ...(typeof scanEnabled === "boolean" ? { scanEnabled } : {}),
        ...(typeof scanFrequency === "string" ? { scanFrequency } : {}),
        ...(typeof scanHour === "number" ? { scanHour } : {}),
        ...(typeof scanMinute === "number" ? { scanMinute } : {}),
        ...(typeof scanSecond === "number" ? { scanSecond } : {}),
        ...(typeof scanAmPm === "string" ? { scanAmPm } : {}),
        ...(typeof scanDayOfWeek === "string" ? { scanDayOfWeek } : {}),
        ...(typeof scanDayOfMonth === "number" ? { scanDayOfMonth } : {}),
        ...(typeof autoPauseAfterRun === "boolean" ? { autoPauseAfterRun } : {}),
      },
    });

    return NextResponse.json({ success: true, repository: updated });
  } catch (err: any) {
    console.error("Error updating repository:", err);
    return NextResponse.json(
      { error: err.message || "Failed to update repository settings." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const existing = await prisma.repository.findFirst({
      where: { id, userId: session.user.id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Repository not found or access denied." },
        { status: 404 }
      );
    }

    // Autonomously remove Graft webhook from GitHub if user is connected
    try {
      const userRecord = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { githubAccessToken: true },
      });
      if (userRecord?.githubAccessToken) {
        await removeRepositoryWebhook({
          repoFullName: existing.fullName,
          githubAccessToken: userRecord.githubAccessToken,
        });
      }
    } catch (whErr) {
      console.warn("[Repositories] Non-fatal webhook removal notice on delete:", whErr);
    }

    await prisma.repository.delete({
      where: { id: existing.id },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error("Error deleting repository:", err);
    return NextResponse.json(
      { error: err.message || "Failed to disconnect repository." },
      { status: 500 }
    );
  }
}

