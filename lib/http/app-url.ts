/**
 * Public app URL resolution.
 *
 * `NEXT_PUBLIC_APP_URL` is the only source of the deployed URL. Next.js inlines
 * `NEXT_PUBLIC_*` values at build time, so a change needs a redeploy. In
 * production a local or private host (localhost, 127.x, 10.x, 192.168.x, ...)
 * is refused because GitHub cannot reach it.
 */

export type AppUrlProblem = "missing" | "invalid" | "non_public";

export type AppUrlResult =
  | { url: string; problem: null }
  | { url: null; problem: AppUrlProblem };

const PROBLEM_MESSAGES: Record<AppUrlProblem, string> = {
  missing:
    "NEXT_PUBLIC_APP_URL is not set. Webhook registration is skipped and GitHub sign-in uses the request host. Set it in the deployment environment and redeploy.",
  invalid:
    "NEXT_PUBLIC_APP_URL is not an http(s) URL, so it is ignored. Set it to the deployed origin and redeploy.",
  non_public:
    "NEXT_PUBLIC_APP_URL points at a local or private host, which GitHub cannot reach, so it is ignored. Set it to the deployed origin and redeploy.",
};

/** True for hosts that are not reachable from the public internet. */
export function isNonPublicHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (!host) return true;

  if (host === "localhost" || host.endsWith(".localhost")) return true;
  if (host.endsWith(".local") || host.endsWith(".internal")) return true;

  const v4 = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    return false;
  }

  if (host.includes(":")) {
    if (host === "::" || host === "::1") return true;
    if (host.startsWith("::ffff:")) return true;
    if (/^f[cd][0-9a-f]{0,2}:/.test(host)) return true;
    if (/^fe[89ab][0-9a-f]?:/.test(host)) return true;
    return false;
  }

  // A single-label name such as a Docker service ("web") is not a public host.
  return !host.includes(".");
}

/** Validates a configured app URL and returns its origin (no path or trailing slash). */
export function resolvePublicAppUrl(raw: string | undefined, isProduction: boolean): AppUrlResult {
  const value = (raw || "").trim();
  if (!value) return { url: null, problem: "missing" };

  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    return { url: null, problem: "invalid" };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { url: null, problem: "invalid" };
  }
  if (isProduction && isNonPublicHost(parsed.hostname)) {
    return { url: null, problem: "non_public" };
  }
  return { url: parsed.origin, problem: null };
}

let warnedProblem: AppUrlProblem | null = null;

/**
 * The deployed app origin, or null when it is unset or unusable. In production a
 * problem is logged once per process with a fixed message.
 */
export function getPublicAppUrl(): string | null {
  const isProduction = process.env.NODE_ENV === "production";
  const result = resolvePublicAppUrl(process.env.NEXT_PUBLIC_APP_URL, isProduction);
  if (result.problem && isProduction && warnedProblem !== result.problem) {
    warnedProblem = result.problem;
    console.warn(`[AppUrl] ${PROBLEM_MESSAGES[result.problem]}`);
  }
  return result.url;
}
