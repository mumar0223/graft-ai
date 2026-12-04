"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { BatSprite, GhostSprite } from "./haunted-sprites";

type HauntVariant = "landing" | "dashboard" | "auth";

interface DriftGhost {
  left: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
  dx: string;
}

interface HoverGhost {
  left: string;
  top: string;
  size: number;
  duration: number;
  delay: number;
  opacity: number;
}

/** Slow upward drifters behind the landing page. */
const LANDING_GHOSTS: DriftGhost[] = [
  { left: "6%", size: 90, duration: 38, delay: 0, opacity: 0.32, dx: "6vw" },
  { left: "78%", size: 120, duration: 46, delay: 9, opacity: 0.26, dx: "-8vw" },
  { left: "42%", size: 64, duration: 34, delay: 19, opacity: 0.22, dx: "5vw" },
  { left: "90%", size: 72, duration: 52, delay: 27, opacity: 0.2, dx: "-6vw" },
];

/** Faint ghosts that hover in place behind the dashboard cards. */
const DASHBOARD_GHOSTS: HoverGhost[] = [
  { left: "72%", top: "22%", size: 110, duration: 9, delay: 0, opacity: 0.09 },
  { left: "34%", top: "64%", size: 80, duration: 11, delay: 2, opacity: 0.07 },
  { left: "88%", top: "74%", size: 64, duration: 8, delay: 4, opacity: 0.06 },
];

/** Hovering ghosts in the corners of the sign-in screens. */
const AUTH_GHOSTS: HoverGhost[] = [
  { left: "8%", top: "18%", size: 96, duration: 8, delay: 0, opacity: 0.22 },
  { left: "84%", top: "28%", size: 76, duration: 10, delay: 1.5, opacity: 0.18 },
];

/** Dashboard routes where people read code or use a 3D canvas: no haunting there. */
const QUIET_DASHBOARD_PREFIXES = [
  "/dashboard/codebase-map",
  "/dashboard/agent-studio",
  "/dashboard/migration-studio/review",
];

const DASHBOARD_BATS_KEY = "graft_haunt_dashboard_bats";

interface BatFlight {
  key: number;
  top: string;
  duration: number;
  sizes: number[];
}

function randomBetween(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function newFlight(): BatFlight {
  return {
    key: Date.now(),
    top: `${Math.round(randomBetween(6, 26))}vh`,
    duration: Math.round(randomBetween(9, 13)),
    sizes: [44, 30, 36].map((s) => Math.round(s * randomBetween(0.85, 1.15))),
  };
}

/**
 * Decorative Kiroween layer: drifting ghosts, a bat flock, fog, and a peeking
 * ghost. Pure SVG + CSS transform/opacity animations, rendered only after mount,
 * click-through (`pointer-events: none`), hidden from screen readers, and
 * removed entirely under `prefers-reduced-motion: reduce` (see globals.css).
 * It never changes layout: it is a fixed layer behind the page content.
 */
export function HauntedBackdrop({ variant }: { variant: HauntVariant }): React.JSX.Element | null {
  const pathname = usePathname() ?? "";
  const [mounted, setMounted] = React.useState(false);
  const [flight, setFlight] = React.useState<BatFlight | null>(null);
  const [peekKey, setPeekKey] = React.useState<number | null>(null);

  const quiet =
    variant === "dashboard" &&
    QUIET_DASHBOARD_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  React.useEffect(() => {
    const raf = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  // Bat flock: landing repeats every 25–40s; dashboard flies once per tab session;
  // auth flies once a few seconds after the page opens.
  React.useEffect(() => {
    if (!mounted || quiet) return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    if (variant === "landing") {
      const schedule = (delayMs: number): void => {
        timers.push(
          setTimeout(() => {
            setFlight(newFlight());
            schedule(randomBetween(25000, 40000));
          }, delayMs)
        );
      };
      schedule(3500);
    } else if (variant === "dashboard") {
      let alreadyFlew = false;
      try {
        alreadyFlew = sessionStorage.getItem(DASHBOARD_BATS_KEY) === "1";
        sessionStorage.setItem(DASHBOARD_BATS_KEY, "1");
      } catch {
        // Storage unavailable: fly once for this mount.
      }
      if (!alreadyFlew) timers.push(setTimeout(() => setFlight(newFlight()), 1500));
    } else {
      timers.push(setTimeout(() => setFlight(newFlight()), 5000));
    }

    return () => timers.forEach(clearTimeout);
  }, [mounted, quiet, variant]);

  // Landing only: a ghost peeks up from the bottom edge now and then.
  React.useEffect(() => {
    if (!mounted || variant !== "landing") return;
    const timers: ReturnType<typeof setTimeout>[] = [];
    const schedule = (delayMs: number): void => {
      timers.push(
        setTimeout(() => {
          setPeekKey(Date.now());
          schedule(randomBetween(28000, 45000));
        }, delayMs)
      );
    };
    schedule(12000);
    return () => timers.forEach(clearTimeout);
  }, [mounted, variant]);

  if (!mounted || quiet) return null;

  const hoverGhosts = variant === "dashboard" ? DASHBOARD_GHOSTS : variant === "auth" ? AUTH_GHOSTS : [];

  return (
    <div className="haunt-layer pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
      {/* Fog along the bottom edge */}
      <div className={`haunt-fog ${variant === "dashboard" ? "opacity-40" : "opacity-70"}`} />

      {/* Landing: slow upward drifters */}
      {variant === "landing" &&
        LANDING_GHOSTS.map((g, i) => (
          <div
            key={`drift-${i}`}
            className="haunt-drift absolute"
            style={
              {
                left: g.left,
                bottom: "-14vh",
                width: g.size,
                animationDuration: `${g.duration}s`,
                animationDelay: `${g.delay}s`,
                "--haunt-o": g.opacity,
                "--haunt-dx": g.dx,
              } as React.CSSProperties
            }
          >
            <div className="haunt-sway">
              <GhostSprite className="w-full h-auto" />
            </div>
          </div>
        ))}

      {/* Dashboard and auth: ghosts hovering in place */}
      {hoverGhosts.map((g, i) => (
        <div
          key={`hover-${i}`}
          className="haunt-hover absolute"
          style={{
            left: g.left,
            top: g.top,
            width: g.size,
            opacity: g.opacity,
            animationDuration: `${g.duration}s`,
            animationDelay: `${g.delay}s`,
          }}
        >
          <GhostSprite className="w-full h-auto" />
        </div>
      ))}

      {/* Auth: a ghost walks along the bottom and stops for a little dance */}
      {variant === "auth" && (
        <div className="haunt-walk absolute bottom-6 left-0 w-16">
          <div className="haunt-dance">
            <div className="haunt-bob">
              <GhostSprite className="w-full h-auto opacity-60" mood="happy" />
            </div>
          </div>
        </div>
      )}

      {/* Bat flock */}
      {flight && (
        <div
          key={flight.key}
          className="haunt-bat-flight absolute left-0"
          style={{ top: flight.top, animationDuration: `${flight.duration}s` }}
          onAnimationEnd={() => setFlight(null)}
        >
          <div className="relative h-24 w-40">
            {flight.sizes.map((size, i) => (
              <div
                key={i}
                className="haunt-bat-bob absolute"
                style={{
                  width: size,
                  left: i * 46,
                  top: i === 1 ? 34 : i * 12,
                  animationDelay: `${i * 0.35}s`,
                  opacity: variant === "dashboard" ? 0.55 : 0.85,
                }}
              >
                <BatSprite className="w-full h-auto" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Landing: peeking ghost */}
      {variant === "landing" && peekKey !== null && (
        <div
          key={peekKey}
          className="haunt-peek absolute bottom-0 left-[6%] w-24"
          onAnimationEnd={() => setPeekKey(null)}
        >
          <GhostSprite className="w-full h-auto opacity-80" />
        </div>
      )}
    </div>
  );
}
