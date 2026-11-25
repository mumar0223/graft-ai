import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { removeRepositoryWebhook } from "@/lib/github/webhook-registrar";
import {
  computeNextScanAt,
  normalizeUtcOffsetMinutes,
  parseScanFrequency,
  validateScheduleFields,
} from "@/lib/automation/schedule";
import { syncRepositorySchedule } from "@/lib/automation/schedule-dispatch";
import { logSafeError } from "@/lib/http/safe-error";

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
      utcOffsetMinutes: rawUtcOffset,
    } = body;

    // Strict user-centric verification: only update if repository belongs to session user
    // Ownership check plus the schedule fields a partial save merges with.
    const existing = await prisma.repository.findFirst({
      where: { id, userId: session.user.id },
      select: {
        id: true,
        scanFrequency: true,
        scanHour: true,
        scanMinute: true,
        scanSecond: true,
        scanAmPm: true,
        scanDayOfWeek: true,
        scanDayOfMonth: true,
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Repository not found or access denied." },
        { status: 404 }
      );
    }

    // A request that carries any timing field is a schedule save; otherwise it is a toggle.
    const isScheduleSave = [
      scanFrequency,
      scanHour,
      scanMinute,
      scanSecond,
      scanAmPm,
      scanDayOfWeek,
      scanDayOfMonth,
    ].some((v) => v !== undefined);
    const utcOffsetMinutes = normalizeUtcOffsetMinutes(rawUtcOffset);

    if (isScheduleSave) {
      const merged = {
        scanFrequency: typeof scanFrequency === "string" ? scanFrequency : existing.scanFrequency,
        scanHour: typeof scanHour === "number" ? scanHour : existing.scanHour,
        scanMinute: typeof scanMinute === "number" ? scanMinute : existing.scanMinute,
        scanSecond: typeof scanSecond === "number" ? scanSecond : existing.scanSecond,
        scanAmPm: typeof scanAmPm === "string" ? scanAmPm : existing.scanAmPm,
        scanDayOfWeek: typeof scanDayOfWeek === "string" ? scanDayOfWeek : existing.scanDayOfWeek,
        scanDayOfMonth: typeof scanDayOfMonth === "number" ? scanDayOfMonth : existing.scanDayOfMonth,
      };
      const invalid = validateScheduleFields(merged);
      if (invalid) {
        return NextResponse.json({ error: invalid }, { status: 400 });
      }
      if (
        parseScanFrequency(merged.scanFrequency)?.kind === "one_time" &&
        !computeNextScanAt(merged, { utcOffsetMinutes: utcOffsetMinutes ?? 0 })
      ) {
        return NextResponse.json(
          { error: "That date and time has already passed. Pick a future time." },
          { status: 400 }
        );
      }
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
      // Return only schedule state; the saved graph and file tree never reach the browser.
      select: {
        id: true,
        scanEnabled: true,
        scanFrequency: true,
        scanHour: true,
        scanMinute: true,
        scanSecond: true,
        scanAmPm: true,
        scanDayOfWeek: true,
        scanDayOfMonth: true,
        autoPauseAfterRun: true,
        nextScanAt: true,
      },
    });

    const schedule = await syncRepositorySchedule({
      repositoryId: updated.id,
      userId: session.user.id,
      mode: isScheduleSave ? "save" : "toggle",
      utcOffsetMinutes,
    });

    return NextResponse.json({
      success: true,
      repository: { ...updated, nextScanAt: schedule.nextScanAt },
      schedule: {
        nextScanAt: schedule.nextScanAt ? schedule.nextScanAt.toISOString() : null,
        queued: schedule.queued,
        message: schedule.message ?? null,
      },
    });
  } catch {
    console.error("Error updating repository settings.");
    return NextResponse.json(
      { error: "Failed to update repository settings." },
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
      select: { id: true, fullName: true },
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
      logSafeError("[Repositories] Non-fatal webhook removal notice on delete", whErr, "warn");
    }

    await prisma.repository.delete({
      where: { id: existing.id },
      select: { id: true },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    logSafeError("Error deleting repository", err);
    return NextResponse.json(
      { error: "Failed to disconnect repository." },
      { status: 500 }
    );
  }
}

