"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { GhostSprite } from "./haunted-sprites";

/** Window event the login and signup forms dispatch when sign-in fails. */
export const BOO_EVENT = "graft:boo";

export interface BooDetail {
  message: string;
}

/** Fires the jumpscare. Safe to call anywhere on the client. */
export function triggerBoo(message: string): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<BooDetail>(BOO_EVENT, { detail: { message } }));
}

const INTRO_KEY_PREFIX = "graft_haunt_intro_";

/**
 * Sign-in screen scares, placed inside the auth card wrapper:
 * - Entrance (once per tab session per page): a big ghost swoops across the
 *   screen, then a ghost rises from behind the card and says hello.
 * - Jumpscare on a failed sign-in (once per page load): a "BOO!" ghost face
 *   zooms in for about a second. The normal error toast still explains what
 *   happened, so the scare never replaces the message.
 * Everything is click-through and removed under prefers-reduced-motion.
 */
export function AuthHaunt(): React.JSX.Element | null {
  const pathname = usePathname() ?? "";
  const isSignup = pathname.startsWith("/signup");
  const [intro, setIntro] = React.useState<"idle" | "flyby" | "peek">("idle");
  const [boo, setBoo] = React.useState<BooDetail | null>(null);
  const booShownRef = React.useRef(false);

  React.useEffect(() => {
    const key = `${INTRO_KEY_PREFIX}${isSignup ? "signup" : "login"}`;
    let seen = false;
    try {
      seen = sessionStorage.getItem(key) === "1";
      sessionStorage.setItem(key, "1");
    } catch {
      // Storage unavailable: show the intro for this mount.
    }
    if (seen) return;
    const timers = [
      setTimeout(() => setIntro("flyby"), 700),
      setTimeout(() => setIntro("peek"), 1900),
      setTimeout(() => setIntro("idle"), 6400),
    ];
    return () => timers.forEach(clearTimeout);
  }, [isSignup]);

  React.useEffect(() => {
    const onBoo = (event: Event): void => {
      if (booShownRef.current) return;
      booShownRef.current = true;
      const detail = (event as CustomEvent<BooDetail>).detail;
      setBoo({ message: detail?.message || "Something went bump." });
    };
    window.addEventListener(BOO_EVENT, onBoo);
    return () => window.removeEventListener(BOO_EVENT, onBoo);
  }, []);

  return (
    <>
      {/* Entrance fly-by across the whole screen */}
      {intro === "flyby" && (
        <div className="haunt-overlay pointer-events-none fixed inset-0 z-40 overflow-hidden" aria-hidden="true">
          <div className="haunt-flyby absolute left-0 top-[28vh] w-56">
            <GhostSprite className="w-full h-auto" mood="boo" />
          </div>
        </div>
      )}

      {/* A ghost rises from behind the card's top edge and says hello.
          The wrapper has 3rem of top padding, so the card's top edge sits at
          top-12: the ghost (behind the card, z-0) tucks its tail under that
          edge, and the bubble (in front, z-20) sits beside its head. */}
      {intro === "peek" && (
        <>
          <div
            className="haunt-overlay haunt-card-peek pointer-events-none absolute top-[-4px] right-8 z-0 w-20"
            aria-hidden="true"
          >
            <GhostSprite className="w-full h-auto" />
          </div>
          <div
            className="haunt-overlay haunt-bubble pointer-events-none absolute top-3 right-[7.5rem] z-20 rounded-xl rounded-br-sm border border-[#FF2A5F]/40 bg-[#140D18]/90 px-3 py-1.5 text-[11px] font-mono text-[#FF6B8E] shadow-lg backdrop-blur-md whitespace-nowrap"
            aria-hidden="true"
          >
            {isSignup ? "Another soul joins us…" : "Welcome back, mortal…"}
          </div>
        </>
      )}

      {/* Jumpscare on a failed sign-in */}
      {boo && (
        <div
          className="haunt-overlay pointer-events-none fixed inset-0 z-[60] flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="haunt-boo-dim absolute inset-0" />
          <div className="haunt-boo relative flex flex-col items-center" onAnimationEnd={() => setBoo(null)}>
            <GhostSprite className="w-64 h-auto" mood="boo" />
            <div className="-mt-2 text-6xl font-black tracking-tight text-[#FF2A5F] [text-shadow:0_0_30px_rgba(255,42,95,0.7)]">
              BOO!
            </div>
            <div className="mt-1 text-sm font-mono text-zinc-200">{boo.message}</div>
          </div>
        </div>
      )}
    </>
  );
}
