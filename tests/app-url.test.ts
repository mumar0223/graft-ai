import { describe, expect, it } from "vitest";
import { isNonPublicHost, resolvePublicAppUrl } from "@/lib/http/app-url";
import { isStaleGraftHook, GRAFT_WEBHOOK_EVENTS } from "@/lib/github/webhook-match";

describe("isNonPublicHost", () => {
  it.each([
    "localhost",
    "app.localhost",
    "127.0.0.1",
    "127.10.0.5",
    "0.0.0.0",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.10",
    "169.254.1.1",
    "100.64.0.1",
    "[::1]",
    "::",
    "[fd00::1]",
    "[fe80::1]",
    "[::ffff:7f00:1]",
    "printer.local",
    "db.internal",
    "web",
    "",
  ])("rejects %s", (host) => {
    expect(isNonPublicHost(host)).toBe(true);
  });

  it.each(["graft.example.com", "my-app.vercel.app", "8.8.8.8", "172.32.0.1", "[2606:4700::1111]"])(
    "accepts %s",
    (host) => {
      expect(isNonPublicHost(host)).toBe(false);
    }
  );
});

describe("resolvePublicAppUrl", () => {
  it("reports a missing value", () => {
    expect(resolvePublicAppUrl(undefined, true)).toEqual({ url: null, problem: "missing" });
    expect(resolvePublicAppUrl("   ", false)).toEqual({ url: null, problem: "missing" });
  });

  it("rejects non-http(s) and malformed values", () => {
    expect(resolvePublicAppUrl("ftp://graft.example.com", true).problem).toBe("invalid");
    expect(resolvePublicAppUrl("graft.example.com", true).problem).toBe("invalid");
  });

  it("refuses local hosts only in production", () => {
    expect(resolvePublicAppUrl("http://localhost:3000", true)).toEqual({ url: null, problem: "non_public" });
    expect(resolvePublicAppUrl("http://localhost:3000", false)).toEqual({
      url: "http://localhost:3000",
      problem: null,
    });
  });

  it("returns the bare origin", () => {
    expect(resolvePublicAppUrl(" https://graft.example.com/some/path/ ", true)).toEqual({
      url: "https://graft.example.com",
      problem: null,
    });
  });
});

describe("isStaleGraftHook", () => {
  const current = "https://graft.example.com/api/webhooks/github";
  const events = [...GRAFT_WEBHOOK_EVENTS];

  it("flags a Graft hook on an older host", () => {
    expect(
      isStaleGraftHook({ id: 1, events, config: { url: "https://abc.ngrok-free.app/api/webhooks/github" } }, current)
    ).toBe(true);
    expect(
      isStaleGraftHook({ id: 2, events, config: { url: "http://localhost:3000/api/webhooks/github/" } }, current)
    ).toBe(true);
  });

  it("keeps the current hook", () => {
    expect(isStaleGraftHook({ id: 3, events, config: { url: current } }, current)).toBe(false);
  });

  it("keeps hooks from other tools", () => {
    expect(
      isStaleGraftHook({ id: 4, events, config: { url: "https://ci.example.com/hooks/github" } }, current)
    ).toBe(false);
    expect(
      isStaleGraftHook({ id: 5, events: ["push"], config: { url: "https://old.example.com/api/webhooks/github" } }, current)
    ).toBe(false);
    expect(isStaleGraftHook({ id: 6, events }, current)).toBe(false);
    expect(isStaleGraftHook({ id: 7, events, config: { url: "not a url" } }, current)).toBe(false);
  });
});
