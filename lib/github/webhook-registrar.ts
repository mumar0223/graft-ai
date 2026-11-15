/**
 * Universal GitHub Webhook Auto-Registrar
 * Autonomously registers the GRAFT security & modernization webhook on connected GitHub repositories
 * via the GitHub REST API using the user's OAuth access token.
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

  const appUrl = (
    process.env.NEXT_PUBLIC_APP_URL || "https://graft.dev"
  ).replace(/\/+$/, "");
  const webhookUrl = `${appUrl}/api/webhooks/github`;
  const webhookSecret = process.env.GITHUB_WEBHOOK_SECRET || "";

  const ghHeaders: Record<string, string> = {
    Authorization: `Bearer ${githubAccessToken}`,
    Accept: "application/vnd.github.v3+json",
    "User-Agent": "graft-webhook-registrar",
  };

  try {
    // 1. Check existing webhooks to avoid duplicates
    const listRes = await fetch(
      `https://api.github.com/repos/${repoFullName}/hooks`,
      {
        headers: ghHeaders,
      },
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
      },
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
      // 422 Unprocessable Entity usually means hook already exists
      return {
        success: true,
        message: "Webhook already configured on GitHub repository.",
      };
    }

    const errDetails = await createRes.text();
    return {
      success: false,
      message: `GitHub responded with HTTP ${createRes.status}: ${errDetails.slice(0, 200)}`,
    };
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.warn(
      `[WebhookRegistrar] Non-fatal auto-registration notice for ${repoFullName}:`,
      errorMsg,
    );
    return {
      success: false,
      message: `Failed to auto-register webhook: ${errorMsg}`,
    };
  }
}
