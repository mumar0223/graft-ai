import * as React from "react";

interface SpriteProps {
  className?: string;
  style?: React.CSSProperties;
}

/**
 * calm: default face. boo: jumpscare. happy: smiling (also used upside down).
 * curious: eyes dart left and right. wink: one eye closed, tongue out.
 * shy: both hands over its eyes ("I'm not looking!").
 */
export type GhostMood = "calm" | "boo" | "happy" | "curious" | "wink" | "shy";

/**
 * A Kiroween ghost drawn as inline SVG (no image request, no CSS filter, so it
 * stays cheap to animate). `mood="boo"` gives the jumpscare face.
 */
export function GhostSprite({
  className,
  style,
  mood = "calm",
}: SpriteProps & { mood?: GhostMood }): React.JSX.Element {
  const id = React.useId().replace(/:/g, "");
  const bodyGradient = `ghost-body-${id}`;
  const haloGradient = `ghost-halo-${id}`;
  return (
    <svg
      viewBox="0 0 64 72"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id={bodyGradient} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
          <stop offset="70%" stopColor="#F3E8FF" stopOpacity="0.82" />
          <stop offset="100%" stopColor="#FF2A5F" stopOpacity="0.35" />
        </linearGradient>
        <radialGradient id={haloGradient} cx="50%" cy="45%" r="55%">
          <stop offset="0%" stopColor="#FF2A5F" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#FF2A5F" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse cx="32" cy="36" rx="32" ry="36" fill={`url(#${haloGradient})`} />
      <path
        d="M32 4 C16.5 4 6 15.5 6 31 V66 l6.5-5.5 6.5 5.5 6.5-5.5 6.5 5.5 6.5-5.5 6.5 5.5 6.5-5.5 6.5 5.5 V31 C58 15.5 47.5 4 32 4Z"
        fill={`url(#${bodyGradient})`}
      />
      {mood === "boo" ? (
        <>
          <path d="M17 24 L28 30 M47 24 L36 30" stroke="#09060C" strokeWidth="3.4" strokeLinecap="round" />
          <ellipse cx="23" cy="33" rx="4" ry="4.6" fill="#09060C" />
          <ellipse cx="41" cy="33" rx="4" ry="4.6" fill="#09060C" />
          <circle cx="24.2" cy="32" r="1.3" fill="#FF2A5F" />
          <circle cx="42.2" cy="32" r="1.3" fill="#FF2A5F" />
          <path
            d="M20 43 Q32 60 44 43 L40.5 46 L37 43.5 L33.5 46.5 L30 43.5 L26.5 46.5 L23 43.5 Z"
            fill="#09060C"
          />
        </>
      ) : mood === "curious" ? (
        <>
          <ellipse cx="23" cy="29" rx="6" ry="7" fill="#FFFFFF" />
          <ellipse cx="41" cy="29" rx="6" ry="7" fill="#FFFFFF" />
          <g className="haunt-eyes-dart">
            <circle cx="23" cy="30" r="3.2" fill="#09060C" />
            <circle cx="41" cy="30" r="3.2" fill="#09060C" />
          </g>
          <ellipse cx="32" cy="45" rx="2.6" ry="3.2" fill="#09060C" />
        </>
      ) : mood === "wink" ? (
        <>
          <path d="M18 30 Q23 26 28 30" stroke="#09060C" strokeWidth="2.8" fill="none" strokeLinecap="round" />
          <ellipse cx="41" cy="29" rx="4" ry="5.5" fill="#09060C" />
          <path d="M24 40 Q32 48 40 40" stroke="#09060C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M31 44.5 Q33.5 50 36 44.5 Z" fill="#FF2A5F" />
          <ellipse cx="17" cy="37" rx="3" ry="2" fill="#FF2A5F" fillOpacity="0.45" />
        </>
      ) : mood === "shy" ? (
        <>
          {/* Same palette as the ghost cursor: white #F8FAFC with a thin crimson #FF2A5F outline. */}
          {/* Left arm and hand: stay over the left eye */}
          <path d="M8.5 49 C11.5 45 14.5 40 17.5 34" stroke="#FF2A5F" strokeWidth="7.4" strokeLinecap="round" fill="none" />
          <path d="M8.5 49 C11.5 45 14.5 40 17.5 34" stroke="#F8FAFC" strokeWidth="5.2" strokeLinecap="round" fill="none" />
          <g transform="translate(22 29) rotate(-20)">
              <ellipse cx="0" cy="2" rx="8.4" ry="5.4" fill="#FF2A5F" fillOpacity="0.12" />
              <g fill="#FF2A5F" stroke="#FF2A5F" strokeWidth="2.2">
                <ellipse cx="0" cy="0" rx="8.4" ry="6.4" />
                <circle cx="-5" cy="-5.4" r="2.7" />
                <circle cx="0" cy="-6.6" r="2.8" />
                <circle cx="5" cy="-5.4" r="2.7" />
              </g>
              <g fill="#F8FAFC">
                <ellipse cx="0" cy="0" rx="8.4" ry="6.4" />
                <circle cx="-5" cy="-5.4" r="2.7" />
                <circle cx="0" cy="-6.6" r="2.8" />
                <circle cx="5" cy="-5.4" r="2.7" />
              </g>
              <path d="M-2.5 -3.2 L-2.5 -1 M2.5 -3.2 L2.5 -1" stroke="#FF2A5F" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
          </g>

          {/* The right eye sits under the right hand and shows when the arm lifts (peek-a-boo) */}
          <circle cx="42.5" cy="33" r="2.6" fill="#09060C" />
          <circle cx="43.4" cy="32.1" r="0.8" fill="#FFFFFF" />

          {/* Right arm and hand move together, pivoting at the shoulder (55.5, 49), so the hand never detaches */}
          <g className="haunt-peekaboo">
            <path d="M55.5 49 C52.5 45 49.5 40 46.5 34" stroke="#FF2A5F" strokeWidth="7.4" strokeLinecap="round" fill="none" />
            <path d="M55.5 49 C52.5 45 49.5 40 46.5 34" stroke="#F8FAFC" strokeWidth="5.2" strokeLinecap="round" fill="none" />
            <g transform="translate(42 29) rotate(20)">
              <ellipse cx="0" cy="2" rx="8.4" ry="5.4" fill="#FF2A5F" fillOpacity="0.12" />
              <g fill="#FF2A5F" stroke="#FF2A5F" strokeWidth="2.2">
                <ellipse cx="0" cy="0" rx="8.4" ry="6.4" />
                <circle cx="-5" cy="-5.4" r="2.7" />
                <circle cx="0" cy="-6.6" r="2.8" />
                <circle cx="5" cy="-5.4" r="2.7" />
              </g>
              <g fill="#F8FAFC">
                <ellipse cx="0" cy="0" rx="8.4" ry="6.4" />
                <circle cx="-5" cy="-5.4" r="2.7" />
                <circle cx="0" cy="-6.6" r="2.8" />
                <circle cx="5" cy="-5.4" r="2.7" />
              </g>
              <path d="M-2.5 -3.2 L-2.5 -1 M2.5 -3.2 L2.5 -1" stroke="#FF2A5F" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
            </g>
          </g>

          {/* Blush and a small worried mouth below the hands */}
          <ellipse cx="23.5" cy="40.5" rx="3" ry="1.8" fill="#FF2A5F" fillOpacity="0.5" />
          <ellipse cx="40.5" cy="40.5" rx="3" ry="1.8" fill="#FF2A5F" fillOpacity="0.5" />
          <ellipse cx="32" cy="46" rx="2.4" ry="2.9" fill="#09060C" />
        </>
      ) : mood === "happy" ? (
        <>
          <path d="M19 30 Q23 25 27 30 M37 30 Q41 25 45 30" stroke="#09060C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <path d="M25 41 Q32 49 39 41" stroke="#09060C" strokeWidth="2.6" fill="none" strokeLinecap="round" />
          <ellipse cx="18" cy="38" rx="3" ry="2" fill="#FF2A5F" fillOpacity="0.45" />
          <ellipse cx="46" cy="38" rx="3" ry="2" fill="#FF2A5F" fillOpacity="0.45" />
        </>
      ) : (
        <>
          <ellipse cx="23" cy="30" rx="4" ry="5.5" fill="#09060C" />
          <ellipse cx="41" cy="30" rx="4" ry="5.5" fill="#09060C" />
          <ellipse cx="32" cy="44" rx="3.6" ry="4.6" fill="#09060C" />
        </>
      )}
    </svg>
  );
}

/** A bat with two flapping wings (the flap is pure CSS on `.haunt-bat-wing`). */
export function BatSprite({ className, style }: SpriteProps): React.JSX.Element {
  const wing =
    "M32 15 C26 5 14 2 2 8 C8 10 10 14 9 18 C14 15 18 17 20 21 C24 17 28 17 32 20Z";
  return (
    <svg
      viewBox="0 0 64 32"
      className={className}
      style={style}
      aria-hidden="true"
      focusable="false"
    >
      <g>
        <path
          className="haunt-bat-wing haunt-bat-wing-left"
          d={wing}
          fill="#140810"
          stroke="#FF2A5F"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
      </g>
      <g transform="translate(64 0) scale(-1 1)">
        <path
          className="haunt-bat-wing haunt-bat-wing-right"
          d={wing}
          fill="#140810"
          stroke="#FF2A5F"
          strokeOpacity="0.55"
          strokeWidth="1"
        />
      </g>
      <ellipse cx="32" cy="17" rx="4.2" ry="6" fill="#140810" stroke="#FF2A5F" strokeOpacity="0.55" strokeWidth="1" />
      <path d="M29 11.5 L30 9 L31 11.5 M33 11.5 L34 9 L35 11.5" fill="#140810" stroke="#FF2A5F" strokeOpacity="0.55" strokeWidth="0.8" />
      <circle cx="30.6" cy="15.5" r="0.9" fill="#FF2A5F" />
      <circle cx="33.4" cy="15.5" r="0.9" fill="#FF2A5F" />
    </svg>
  );
}
