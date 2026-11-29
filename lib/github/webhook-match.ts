/** Pure helpers for recognizing Graft webhooks in a repository's hook list. */

export const GRAFT_WEBHOOK_PATH = "/api/webhooks/github";

export const GRAFT_WEBHOOK_EVENTS = [
  "push",
  "dependabot_alert",
  "repository_vulnerability_alert",
] as const;

export interface GitHubHookSummary {
  id: number;
  events?: string[];
  config?: { url?: string };
}

/**
 * True when a hook is a Graft hook left on an older host: its URL path is the
 * Graft webhook path, it subscribes to every Graft event, and its URL differs
 * from the current webhook URL.
 */
export function isStaleGraftHook(hook: GitHubHookSummary, currentWebhookUrl: string): boolean {
  const url = hook.config?.url;
  if (!url || url === currentWebhookUrl) return false;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return false;
  }
  if (parsed.pathname.replace(/\/+$/, "") !== GRAFT_WEBHOOK_PATH) return false;

  const events = hook.events ?? [];
  return GRAFT_WEBHOOK_EVENTS.every((event) => events.includes(event));
}
