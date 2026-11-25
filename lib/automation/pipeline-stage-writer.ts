import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import {
  formatStageDuration,
  readStageLogs,
  stageKey,
  type StageLogEntry,
} from "@/lib/automation/pipeline-stages";

/**
 * Marks a stage as running and saves its start time. Stage 1 starts at the run's
 * own creation time, so its timer counts from the click that queued the run.
 * A retried step keeps its original start time. Returns the start time in ms.
 */
export async function beginPipelineStage(
  scanJobId: string | undefined,
  stageId: number,
  stageName: string,
  entry: Pick<StageLogEntry, "logs" | "toolCalls"> = {}
): Promise<number> {
  const fallbackStart = Date.now();
  if (!scanJobId) return fallbackStart;

  const job = await prisma.scanJob.findUnique({
    where: { id: scanJobId },
    select: { stageLogs: true, startedAt: true },
  });
  if (!job) return fallbackStart;

  const logs = readStageLogs(job.stageLogs);
  const key = stageKey(stageId);
  const existing = logs[key];
  const existingStart = existing?.startedAt ? new Date(existing.startedAt).getTime() : NaN;
  const startMs = Number.isFinite(existingStart)
    ? existingStart
    : stageId === 1
      ? job.startedAt.getTime()
      : fallbackStart;

  await prisma.scanJob.update({
    where: { id: scanJobId },
    data: {
      stage: stageId,
      currentStageName: stageName,
      status: "RUNNING",
      stageLogs: {
        ...logs,
        [key]: {
          ...existing,
          ...entry,
          status: "running",
          startedAt: new Date(startMs).toISOString(),
        },
      } as unknown as Prisma.InputJsonValue,
    },
    // The written stage logs are not needed back.
    select: { id: true },
  });
  return startMs;
}

/**
 * Saves a stage's final record. The duration is measured from the same start
 * time the live timer counts from, so the saved number matches what users watched.
 */
export async function finishPipelineStage(
  scanJobId: string | undefined,
  stageId: number,
  startMs: number,
  entry: Omit<StageLogEntry, "startedAt" | "completedAt" | "durationMs" | "duration">,
  jobData: Omit<Prisma.ScanJobUpdateInput, "stageLogs"> = {}
): Promise<{ durationMs: number; duration: string }> {
  const endMs = Date.now();
  const durationMs = Math.max(0, endMs - startMs);
  const duration = formatStageDuration(durationMs);
  if (!scanJobId) return { durationMs, duration };

  const job = await prisma.scanJob.findUnique({
    where: { id: scanJobId },
    select: { stageLogs: true },
  });
  const logs = readStageLogs(job?.stageLogs);
  const key = stageKey(stageId);

  await prisma.scanJob.update({
    where: { id: scanJobId },
    data: {
      ...jobData,
      stageLogs: {
        ...logs,
        [key]: {
          ...logs[key],
          ...entry,
          startedAt: new Date(startMs).toISOString(),
          completedAt: new Date(endMs).toISOString(),
          durationMs,
          duration,
        },
      } as unknown as Prisma.InputJsonValue,
    },
    select: { id: true },
  });
  return { durationMs, duration };
}
