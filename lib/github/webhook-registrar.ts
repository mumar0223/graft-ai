import { prisma } from "@/lib/prisma";
import { describeErrorSafely } from "@/lib/http/safe-error";

/**
 * Universal GitHub Webhook Auto-Registrar & Lifecycle Manager
 * Autonomously registers, reconciles, and cleans up GRAFT security & modernization webhooks
 * on connected GitHub repositories via the GitHub REST API using the user's OAuth access token.
 *
 * Events subscribed:
 * - push (commits & code changes)
 * - dependabot_alert (vulnerabilities & dependency advisories)
 * - repository_vulnerability_alert (security alerts)
 */

export interface AutoRegisterWebhookResult {
  success: boolean;
  hookId?: number;
  message: string;
}

export interface WebhookConfig {
  appUrl: string | null;
  webhookUrl: string | null;
  webhookSecret: string;
}

/**
 * Resolves the public webhook target from NEXT_PUBLIC_APP_URL. Returns null URLs when the
 * variable is missing or not an http(s) URL so callers never register hooks against a
 * domain this deployment does not own.
 */
export function getWebhookConfig(): WebhookConfig {
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET || "";
  const raw = (process.env.NEXT_PUBLIC_APP_URL || "").trim().replace(/\/+$/, "");
  if (!raw) return { appUrl: null, webhookUrl: null, webhookSecret };
  try {
    const parsed = new URL(raw);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
      return { appUrl: null, webhookUrl: null, webhookSecret };
    }
  } catch {
    return { appUrl: null, webhookUrl: null, webhookSecret };
  }
  return { appUrl: raw, webhookUrl: `${raw}/api/webhooks/github`, webhookSecret };
}

/**
 * Register the Graft webhook on a single GitHub repository.
 */
export async function autoRegisterRepositoryWebhook(opts: {
  repoFullName: string;
  githubAccessToken: string;
}): Promise<AutoRegisterWebhookResult> {
  const { repoFullName, githubAccessToken } = opts;

  if (!repoFullName || !githubAccessToken) {
    return {
      success: false,
      message: "Missing repository name or GitHub access token.",
    };
  }

  const { webhookUrl, webhookSecret } = getWebhookConfig();
  if (!webhookUrl) {
    return {
      success: false,
      message: "Webhook registration skipped: NEXT_PUBLIC_APP_URL is not configured.",
    };
  }

  const ghHeaders: Record<string, string> = {
    Authorization: `Bearer ${githubAccessToken}`,
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "graft-webhook-registrar",
  };

  try {
    // 1. Check existing webhooks to avoid duplicates
    const listRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/hooks`,
      { headers: ghHeaders }
    );

    if (listRes.ok) {
      const hooks = (await listRes.json()) as Array<{
        id: number;
        config?: { url?: string };
      }>;

      const existingHook = hooks.find((h) => h.config?.url === webhookUrl);
      if (existingHook) {
        return {
          success: true,
          hookId: existingHook.id,
          message: `Webhook already registered on GitHub (Hook ID: ${existingHook.id}).`,
        };
      }
    } else if (listRes.status === 403 || listRes.status === 404) {
      const errText = await listRes.text();
      return {
        success: false,
        message: `GitHub token lacks webhook read permission (HTTP ${listRes.status}): ${errText.slice(0, 150)}`,
      };
    }

    // 2. Register the webhook via GitHub REST API
    const createRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/hooks`,
      {
        method: "POST",
        headers: {
          ...ghHeaders,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          name: "web",
          active: true,
          events: [
            "push",
            "dependabot_alert",
            "repository_vulnerability_alert",
          ],
          config: {
            url: webhookUrl,
            content_type: "json",
            secret: webhookSecret,
            insecure_ssl: "0",
          },
        }),
      }
    );

    if (createRes.status === 201) {
      const createdHook = (await createRes.json()) as { id: number };
      return {
        success: true,
        hookId: createdHook.id,
        message: `Autonomous webhook successfully registered on GitHub (Hook ID: ${createdHook.id}).`,
      };
    }

    if (createRes.status === 422) {
      return {
        success: true,
        message: "Webhook already configured on GitHub repository.",
      };
    }

    // GitHub response bodies are provider data; report only the status code.
    return {
      success: false,
      message: `GitHub responded with HTTP ${createRes.status} while registering the webhook.`,
    };
  } catch (err: unknown) {
    console.warn(`[WebhookRegistrar] Non-fatal auto-registration notice for ${repoFullName}: ${describeErrorSafely(err)}`);
    return {
      success: false,
      message: "Failed to auto-register the GitHub webhook. Graft will retry on the next sync.",
    };
  }
}

/**
 * Delete the Graft webhook from a single GitHub repository.
 */
export async function removeRepositoryWebhook(opts: {
  repoFullName: string;
  githubAccessToken: string;
}): Promise<{ success: boolean; message: string }> {
  const { repoFullName, githubAccessToken } = opts;

  if (!repoFullName || !githubAccessToken) {
    return { success: false, message: "Missing repository name or access token." };
  }

  const { webhookUrl } = getWebhookConfig();
  if (!webhookUrl) {
    return {
      success: false,
      message: "Webhook removal skipped: NEXT_PUBLIC_APP_URL is not configured.",
    };
  }

  const ghHeaders: Record<string, string> = {
    Authorization: `Bearer ${githubAccessToken}`,
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "graft-webhook-registrar",
  };

  try {
    const listRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/hooks`,
      { headers: ghHeaders }
    );

    if (!listRes.ok) {
      return { success: false, message: `Could not list hooks (HTTP ${listRes.status})` };
    }

    const hooks = (await listRes.json()) as Array<{
      id: number;
      config?: { url?: string };
    }>;

    const targetHook = hooks.find((h) => h.config?.url === webhookUrl);
    if (!targetHook) {
      return { success: true, message: "No Graft webhook found on repository." };
    }

    const deleteRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/hooks/${targetHook.id}`,
      {
        method: "DELETE",
        headers: ghHeaders,
      }
    );

    if (deleteRes.status === 204 || deleteRes.ok) {
      return { success: true, message: `Webhook ${targetHook.id} removed successfully.` };
    }

    return {
      success: false,
      message: `Failed to delete webhook (HTTP ${deleteRes.status})`,
    };
  } catch (err: unknown) {
    console.warn(`[WebhookRegistrar] Non-fatal removal notice for ${repoFullName}: ${describeErrorSafely(err)}`);
    return { success: false, message: "Failed to remove the GitHub webhook." };
  }
}

/**
 * Autonomously sync/reconcile webhooks across all connected repositories of a user.
 * Called on OAuth Login, Sign-Up, Reconnect, and Import.
 */
export async function syncUserRepositoryWebhooks(
  userId: string,
  githubAccessToken: string
): Promise<{ total: number; successful: number }> {
  try {
    const repos = await prisma.repository.findMany({
      where: { userId },
      select: { fullName: true },
    });

    if (!repos.length) return { total: 0, successful: 0 };

    let successful = 0;
    for (const repo of repos) {
      const res = await autoRegisterRepositoryWebhook({
        repoFullName: repo.fullName,
        githubAccessToken,
      });
      if (res.success) successful++;
    }

    return { total: repos.length, successful };
  } catch (err) {
    console.warn("[WebhookRegistrar] Sync repositories webhook error:", err);
    return { total: 0, successful: 0 };
  }
}

/**
 * Autonomously clean up all Graft webhooks across all connected repositories of a user.
 * Called when disconnecting GitHub account.
 */
export async function removeAllUserWebhooks(
  userId: string,
  githubAccessToken: string
): Promise<{ total: number; removed: number }> {
  try {
    const repos = await prisma.repository.findMany({
      where: { userId },
      select: { fullName: true },
    });

    if (!repos.length) return { total: 0, removed: 0 };

    let removed = 0;
    for (const repo of repos) {
      const res = await removeRepositoryWebhook({
        repoFullName: repo.fullName,
        githubAccessToken,
      });
      if (res.success) removed++;
    }

    return { total: repos.length, removed };
  } catch (err) {
    console.warn("[WebhookRegistrar] Remove all webhooks error:", err);
    return { total: 0, removed: 0 };
  }
}
