import { randomBytes, timingSafeEqual } from "crypto";

/**
 * One-time GitHub sign-in `state` value. The start route stores it in an
 * HTTP-only cookie and sends it to GitHub; the callback accepts the code only
 * when GitHub returns the same value. This stops a third party from finishing
 * a sign-in they started in someone else's browser.
 */
export const OAUTH_STATE_COOKIE = "graft_oauth_state";
export const OAUTH_STATE_COOKIE_PATH = "/api/auth/callback/github";
export const OAUTH_STATE_MAX_AGE_SECONDS = 600;

export function createOAuthState(): string {
  return randomBytes(32).toString("hex");
}

export function isValidOAuthState(
  expected: string | undefined,
  received: string | null
): boolean {
  if (!expected || !received) return false;
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(received, "utf8");
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
