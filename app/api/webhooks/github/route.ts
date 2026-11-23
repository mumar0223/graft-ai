import crypto from "crypto";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { inngest } from "@/lib/inngest/client";
import {
  applySecurityFixesWithPreCheck,
  executeAndPersistSecurityAudit,
} from "@/lib/security/vulnerability-advisor";

function verifyGitHubSignature(payload: string, signatureHeader: string | null, secret: string): boolean {
  if (!signatureHeader || !signatureHeader.startsWith("sha256=")) return false;
  const expected = `sha256=${crypto.createHmac("sha256", secret).update(payload).digest("hex")}`;
  const sigBuf = Buffer.from(signatureHeader);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length) return false;
  return crypto.timingSafeEqual(sigBuf, expBuf);
}

/**
 * GitHub Push & Dependabot Vulnerability Alert Webhook Handler.
 * Triggers immediate background security analysis via Next.js `after()` when CVEs or commits arrive.
 */
export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET;

  // Fail closed in production: unsigned webhook deliveries are never accepted there.
  if (!webhookSecret && process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Webhook receiver is not configured." }, { status: 503 });
  }

  if (webhookSecret) {
    const signature = req.headers.get("x-hub-signature-256");
    if (!verifyGitHubSignature(rawBody, signature, webhookSecret)) {
      return NextResponse.json({ error: "Invalid webhook signature." }, { status: 401 });
    }
  }

  const eventType = req.headers.get("x-github-event") || "";
  if (
    eventType !== "dependabot_alert" &&
    eventType !== "repository_vulnerability_alert" &&
    eventType !== "push" &&
    eventType !== "ping"
  ) {
    return NextResponse.json({ ignored: true, eventType });
  }

  if (eventType === "ping") {
    return NextResponse.json({ ok: true, message: "Graft security webhook active." });
  }

  try {
    const payload = JSON.parse(rawBody) as {
      repository?: { full_name?: string; default_branch?: string };
      ref?: string;
      after?: string;
      deleted?: boolean;
    };
    const fullName = payload.repository?.full_name;
    if (!fullName) {
      return NextResponse.json({ ignored: true, reason: "Missing repository.full_name" });
    }

    const repo = await prisma.repository.findUnique({
      where: { fullName },
      select: {
        id: true,
        name: true,
        userId: true,
        scanEnabled: true,
        scanFrequency: true,
        defaultBranch: true,
        user: { select: { settings: true } },
      },
    });

    if (!repo) {
      return NextResponse.json({ ignored: true, reason: "Repository not registered in Graft." });
    }

    // "On Push" schedule: a push to the default branch runs the full 5-stage sweep,
    // once per pushed commit. The pipeline includes the security audit, so nothing else runs.
    if (eventType === "push" && repo.scanFrequency === "webhook") {
      const defaultRef = `refs/heads/${repo.defaultBranch || payload.repository?.default_branch || "main"}`;
      const headSha = typeof payload.after === "string" ? payload.after : "";
      if (!repo.scanEnabled || payload.deleted || payload.ref !== defaultRef || !/^[0-9a-f]{40}$/.test(headSha) || /^0+$/.test(headSha)) {
        return NextResponse.json({ ignored: true, reason: "Push does not trigger a sweep for this repository." });
      }

      after(async () => {
        try {
          // GitHub can redeliver a webhook. A fixed job ID per commit makes the second
          // create fail on the primary key, so one commit gets exactly one sweep.
          const commitTag = `(${headSha.slice(0, 12)})`;
          const pushJobId = `push-${repo.id}-${headSha.slice(0, 12)}`;
          const job = await prisma.scanJob.create({
            data: {
              id: pushJobId,
              userId: repo.userId,
              repositoryId: repo.id,
              status: "RUNNING",
              stage: 1,
              currentStageName: "Dependency Sentinel",
              triggeredBy: "WEBHOOK",
              summary: `Push-Triggered 5-Stage Modernization Sweep for ${repo.name} ${commitTag}`,
              stageLogs: {
                step1: {
                  logs: [`[Webhook] Push to ${defaultRef} (${headSha.slice(0, 7)}). Dispatching pipeline...`],
                  toolCalls: ["read_package_json"],
                  status: "running",
                },
              },
              toolCalls: ["read_package_json"],
            },
          });
          try {
            await inngest.send({
              // One sweep per pushed commit, even if GitHub redelivers the webhook.
              id: `push-${repo.id}-${headSha}`,
              name: "repo/modernize.requested",
              data: { repositoryId: repo.id, scanJobId: job.id },
            });
            await prisma.repository.update({ where: { id: repo.id }, data: { lastScanAt: new Date() } });
          } catch {
            await prisma.scanJob.delete({ where: { id: job.id } }).catch(() => {});
            console.warn("[Webhook] Push sweep could not be dispatched; the worker may be offline.");
          }
        } catch {
          // Most often a redelivered push whose job already exists; nothing else to do.
          console.warn("[Webhook] Push sweep skipped (already queued for this commit or could not be created).");
        }
      });

      return NextResponse.json({ accepted: true, eventType, fullName, action: "push_sweep" }, { status: 202 });
    }

    await prisma.vulnerabilityReport.upsert({
      where: { repositoryId: repo.id },
      create: { userId: repo.userId, repositoryId: repo.id, status: "RUNNING" },
      update: { status: "RUNNING", error: null },
    });

    after(async () => {
      const audit = await executeAndPersistSecurityAudit({
        userId: repo.userId,
        repositoryId: repo.id,
      });

      // Automatic remediation PRs require the owner's explicit opt-in through the
      // `autoOpenPRs` setting (default false). Without it the audit is persisted for review only.
      const ownerSettings =
        repo.user?.settings && typeof repo.user.settings === "object" && !Array.isArray(repo.user.settings)
          ? (repo.user.settings as Record<string, unknown>)
          : {};
      const autoRemediationAuthorized = ownerSettings.autoOpenPRs === true;

      if (
        autoRemediationAuthorized &&
        audit &&
        audit.vulnerableCount > 0 &&
        (audit.criticalCount > 0 || audit.highCount > 0) &&
        (audit.upgradeCount > 0 || audit.downgradeCount > 0)
      ) {
        try {
          await applySecurityFixesWithPreCheck({
            userId: repo.userId,
            repositoryId: repo.id,
          });
        } catch {
          console.warn("[Webhook] Automatic security fix PR was skipped after a remediation error.");
        }
      }
    });

    return NextResponse.json({ accepted: true, eventType, fullName }, { status: 202 });
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }
}

