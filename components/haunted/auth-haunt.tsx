"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { BatSprite, GhostSprite, type GhostMood } from "./haunted-sprites";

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

type Edge = "top" | "bottom" | "left" | "right";

interface Peek {
  key: number;
  edge: Edge;
  /** Percent along the edge (left for top/bottom, top for left/right). */
  pos: number;
}

/** Each edge has its own face and its own animation (see the haunt-peek-* classes). */
const EDGE_MOOD: Record<Edge, GhostMood> = {
  top: "curious",
  bottom: "happy",
  left: "curious",
  right: "wink",
};

const LOGIN_LINES = ["Welcome back, mortal…", "Your code missed you…", "The dead deps await…"];
const SIGNUP_LINES = ["Another soul joins us…", "Fresh code to haunt…", "Sign here, in ink…"];

/** The auth wrapper has 3rem (48px) of padding above and below the card. */
const CARD_INSET_PX = 48;

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pickEdge(previous: Edge | null, narrow: boolean): Edge {
  const edges: Edge[] = narrow ? ["top", "bottom"] : ["top", "bottom", "left", "right"];
  const choices = edges.filter((e) => e !== previous);
  return choices[Math.floor(Math.random() * choices.length)];
}

/**
 * Sign-in screen scares, placed inside the auth card wrapper.
 * - Welcome, every time the page opens: a ghost swoops across the screen, then
 *   one rises from behind the card with a random line.
 * - While the page is open: a ghost peeks from a random edge of the card every
 *   8–15 s, one at a time, never the same edge twice in a row. Top: curious,
 *   looking around. Bottom: hanging upside down and swinging. Left: leaning in
 *   to read the form. Right: a quick wink. Phones use only top and bottom.
 * - Password field focused: a shy ghost covers its eyes until the field blurs.
 * - Now and then a bat drops from the card's top-right corner and flies off.
 * - A failed sign-in: a "BOO!" jumpscare (once per page load). The error toast
 *   still explains what happened.
 * Ghosts sit behind the card (z-0) and only emerge past its edges, so nothing
 * covers the form. Everything is click-through, pauses in background tabs, and
 * is removed under prefers-reduced-motion.
 */
export function AuthHaunt(): React.JSX.Element | null {
  const pathname = usePathname() ?? "";
  const isSignup = pathname.startsWith("/signup");
  const containerRef = React.useRef<HTMLDivElement>(null);

  const [intro, setIntro] = React.useState<"idle" | "flyby" | "peek">("idle");
  const [line, setLine] = React.useState("");
  const [peek, setPeek] = React.useState<Peek | null>(null);
  const [shy, setShy] = React.useState<{ top: number; leaving: boolean } | null>(null);
  const [batKey, setBatKey] = React.useState<number | null>(null);
  const [boo, setBoo] = React.useState<BooDetail | null>(null);

  const booShownRef = React.useRef(false);
  const lastEdgeRef = React.useRef<Edge | null>(null);
  const shyActiveRef = React.useRef(false);

  // Welcome, every time the page opens.
  React.useEffect(() => {
    const lines = isSignup ? SIGNUP_LINES : LOGIN_LINES;
    const timers = [
      setTimeout(() => {
        setLine(lines[Math.floor(Math.random() * lines.length)]);
        setIntro("flyby");
      }, 700),
      setTimeout(() => setIntro("peek"), 1900),
      setTimeout(() => setIntro("idle"), 6400),
    ];
    return () => timers.forEach(clearTimeout);
  }, [isSignup]);

  // Random edge peeks for as long as the page is open.
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delayMs: number): void => {
      timer = setTimeout(() => {
        if (!document.hidden && !shyActiveRef.current) {
          const narrow = window.innerWidth < 640;
          const edge = pickEdge(lastEdgeRef.current, narrow);
          lastEdgeRef.current = edge;
          setPeek({ key: Date.now(), edge, pos: Math.round(randomBetween(20, 80)) });
        }
        schedule(randomBetween(8000, 15000));
      }, delayMs);
    };
    schedule(randomBetween(13000, 17000));
    return () => clearTimeout(timer);
  }, []);

  // A bat drops from the card's top-right corner now and then.
  React.useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = (delayMs: number): void => {
      timer = setTimeout(() => {
        if (!document.hidden) setBatKey(Date.now());
        schedule(randomBetween(18000, 30000));
      }, delayMs);
    };
    schedule(randomBetween(9000, 12000));
    return () => clearTimeout(timer);
  }, []);

  // The shy ghost covers its eyes while the password field has focus.
  React.useEffect(() => {
    const isPassword = (el: EventTarget | null): el is HTMLInputElement =>
      el instanceof HTMLInputElement && el.type === "password";

    const onFocusIn = (event: FocusEvent): void => {
      if (!isPassword(event.target)) return;
      const container = containerRef.current;
      if (!container) return;
      const box = container.getBoundingClientRect();
      const field = event.target.getBoundingClientRect();
      const top = field.top + field.height / 2 - box.top;
      shyActiveRef.current = true;
      setPeek(null);
      setShy({ top, leaving: false });
    };
    const onFocusOut = (event: FocusEvent): void => {
      if (!isPassword(event.target)) return;
      shyActiveRef.current = false;
      setShy((current) => (current ? { ...current, leaving: true } : null));
    };

    document.addEventListener("focusin", onFocusIn);
    document.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("focusin", onFocusIn);
      document.removeEventListener("focusout", onFocusOut);
    };
  }, []);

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

  const peekStyle = (p: Peek): React.CSSProperties => {
    switch (p.edge) {
      case "top":
        return { top: CARD_INSET_PX, left: `${p.pos}%` };
      case "bottom":
        return { bottom: CARD_INSET_PX, left: `${p.pos}%` };
      case "left":
        return { left: 0, top: `${p.pos}%` };
      case "right":
        return { right: 0, top: `${p.pos}%` };
    }
  };

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0" aria-hidden="true">
      {/* Welcome fly-by across the whole screen */}
      {intro === "flyby" && (
        <div className="haunt-overlay fixed inset-0 z-40 overflow-hidden">
          <div className="haunt-flyby absolute left-0 top-[28vh] w-56">
            <GhostSprite className="w-full h-auto" mood="boo" />
          </div>
        </div>
      )}

      {/* Welcome: a ghost rises from behind the card's top edge and says hello.
          The ghost (behind the card, z-0) tucks its tail under the edge; the
          bubble (in front, z-20) sits beside its head. */}
      {intro === "peek" && (
        <>
          <div className="haunt-overlay haunt-card-peek absolute top-[-4px] right-8 z-0 w-20">
            <GhostSprite className="w-full h-auto" />
          </div>
          <div className="haunt-overlay haunt-bubble absolute top-3 right-[7.5rem] z-20 rounded-xl rounded-br-sm border border-[#FF2A5F]/40 bg-[#140D18]/90 px-3 py-1.5 text-[11px] font-mono text-[#FF6B8E] shadow-lg backdrop-blur-md whitespace-nowrap">
            {line}
          </div>
        </>
      )}

      {/* Random edge peek */}
      {peek && (
        <div
          key={peek.key}
          className={`haunt-overlay absolute z-0 w-16 haunt-peek-${peek.edge}`}
          style={peekStyle(peek)}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setPeek(null);
          }}
        >
          <div className={peek.edge === "bottom" ? "haunt-hang" : peek.edge === "top" ? "haunt-wave" : ""}>
            <GhostSprite className="w-full h-auto" mood={EDGE_MOOD[peek.edge]} />
          </div>
        </div>
      )}

      {/* Shy ghost beside the password field */}
      {shy && (
        <div
          className={`haunt-overlay absolute right-0 z-0 w-16 ${shy.leaving ? "haunt-shy-out" : "haunt-shy-in"}`}
          style={{ top: shy.top }}
          onAnimationEnd={() => {
            if (shy.leaving) setShy(null);
          }}
        >
          <GhostSprite className="w-full h-auto" mood="shy" />
        </div>
      )}

      {/* Bat dropping from the card's top-right corner, in front of the card's empty corner padding */}
      {batKey !== null && (
        <div
          key={batKey}
          className="haunt-overlay haunt-bat-drop absolute right-3 z-20 w-9"
          style={{ top: CARD_INSET_PX + 2 }}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setBatKey(null);
          }}
        >
          <div className="haunt-bat-hang">
            <BatSprite className="w-full h-auto" />
          </div>
        </div>
      )}

      {/* Jumpscare on a failed sign-in */}
      {boo && (
        <div className="haunt-overlay fixed inset-0 z-[60] flex items-center justify-center">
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
    </div>
  );
}
