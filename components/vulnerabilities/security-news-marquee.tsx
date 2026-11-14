"use client";

import * as React from "react";
import { ChevronRight, Newspaper } from "lucide-react";
import type { AdvisoryNewsCard } from "@/lib/security/vulnerability-advisor";

interface SecurityNewsMarqueeProps {
  items: AdvisoryNewsCard[];
  title?: string;
}

function getSafeUrl(raw?: string | null): string | null {
  if (!raw || typeof raw !== "string") return null;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatShortDate(raw?: string | null): string | null {
  if (!raw) return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) return raw.slice(0, 16);
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function isLowResThumbnail(url?: string | null): boolean {
  if (!url) return false;
  return /(?:encrypted-tbn\d*\.gstatic\.com|serpapi\.com\/searches\/.*thumbnail|lh\d+\.googleusercontent\.com\/.*=[sw]\d{1,3}(?:-|$)|[?&](?:w|width|sz)=(?:[1-9]\d?|1\d{2})(?:&|$))/i.test(
    url,
  );
}

function upgradeThumbnailUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/lh\d+\.googleusercontent\.com/i.test(url) && /=[sw]\d+/i.test(url)) {
    return url.replace(/=[sw]\d+(-h\d+)?(-c)?/i, "=s600");
  }
  return url;
}

function MarqueeArticleCard({ card }: { card: AdvisoryNewsCard }) {
  const [highResFailed, setHighResFailed] = React.useState(false);
  const [thumbFailed, setThumbFailed] = React.useState(false);

  const safeHref = getSafeUrl(card.url);
  const formattedDate = formatShortDate(card.publishedAt);

  // 3-Tier Image Cascade:
  // Priority 1: High-res cover image
  // Priority 2: Fallback thumbnail with ambient framing (crisp, not stretched)
  // Priority 3: Obsidian / crimson editorial card
  const isDirectLowRes = isLowResThumbnail(card.imageUrl);
  const rawHighRes = !isDirectLowRes ? card.imageUrl : null;
  const rawThumbnail =
    upgradeThumbnailUrl(card.thumbnailUrl) ||
    card.thumbnailUrl ||
    (isDirectLowRes
      ? upgradeThumbnailUrl(card.imageUrl) || card.imageUrl
      : null);

  const safeHighRes = !highResFailed ? getSafeUrl(rawHighRes) : null;
  const safeThumb = !thumbFailed ? getSafeUrl(rawThumbnail) : null;

  const inner = (
    <div className="w-[265px] sm:w-[285px] shrink-0 h-full rounded-xl border border-[#28192D] bg-[#0E0812]/95 hover:border-[#FF2A5F]/55 hover:bg-[#140D18] transition-all overflow-hidden flex flex-col justify-between group">
      {/* Top Media Header */}
      <div>
        {safeHighRes ? (
          // Priority 1: Full-bleed High-Res Cover
          <div className="relative aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeHighRes}
              alt={card.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setHighResFailed(true)}
              onLoad={(e) => {
                if (
                  e.currentTarget.naturalWidth > 0 &&
                  e.currentTarget.naturalWidth < 180
                ) {
                  setHighResFailed(true);
                }
              }}
              className="h-full w-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
            />
            <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
              <span className="rounded-md bg-black/75 backdrop-blur-md border border-white/10 px-2 py-0.5 text-[10px] font-mono font-bold text-zinc-100">
                {card.packageName}
              </span>
            </div>
          </div>
        ) : safeThumb ? (
          // Priority 2: Crisp Ambient Framed Thumbnail (never stretched blurry)
          <div className="relative aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] overflow-hidden flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeThumb}
              alt=""
              aria-hidden="true"
              className="absolute inset-0 h-full w-full object-cover scale-150 blur-xl opacity-35 pointer-events-none"
            />
            <div className="absolute inset-0 bg-black/25" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeThumb}
              alt={card.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="relative z-10 max-h-[82%] max-w-[85%] object-contain rounded-md drop-shadow-lg group-hover:scale-105 transition-transform duration-300"
            />
            <div className="absolute top-2.5 left-2.5 z-20 flex items-center gap-1.5">
              <span className="rounded-md bg-black/80 backdrop-blur-md border border-white/15 px-2 py-0.5 text-[10px] font-mono font-bold text-zinc-100">
                {card.packageName}
              </span>
            </div>
          </div>
        ) : (
          // Priority 3: Obsidian / Crimson Editorial Card
          <div className="relative aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] overflow-hidden">
            <div className="h-full w-full flex flex-col justify-between p-3.5 bg-[radial-gradient(circle_at_top_right,rgba(255,42,95,0.18),transparent_60%)]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1 rounded-md border border-[#FF2A5F]/35 bg-[#FF2A5F]/15 px-2 py-0.5 text-[10px] font-mono font-bold text-[#FF6B8E]">
                  <Newspaper className="h-3 w-3" />
                  SECURITY NEWS
                </span>
                <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[10px] font-mono text-zinc-300 truncate max-w-[110px]">
                  {card.packageName}
                </span>
              </div>
              <div className="text-[11px] font-mono text-zinc-400 truncate">
                {card.source}
              </div>
            </div>
          </div>
        )}

        {/* Body */}
        <div className="p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2 text-[10.5px] font-mono text-muted-foreground">
            <span className="truncate">{card.source}</span>
            {formattedDate && <span className="shrink-0">{formattedDate}</span>}
          </div>

          <h3 className="text-xs font-bold text-white group-hover:text-[#FF6B8E] transition-colors line-clamp-2 leading-snug">
            {card.title}
          </h3>

          {card.summary && (
            <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed font-sans">
              {card.summary}
            </p>
          )}
        </div>
      </div>

      {/* Footer */}
      <div className="px-3.5 pb-3 pt-2 border-t border-white/5 flex items-center justify-between gap-2 text-[10.5px] font-mono">
        <span className="text-emerald-400 truncate">
          {card.recommendedVersion
            ? `Safe: ${card.recommendedVersion}`
            : card.severity}
        </span>
        <span className="inline-flex items-center gap-0.5 text-zinc-300 group-hover:text-white shrink-0">
          Read article <ChevronRight className="h-3 w-3" />
        </span>
      </div>
    </div>
  );

  if (safeHref) {
    return (
      <a
        href={safeHref}
        target="_blank"
        rel="noopener noreferrer"
        className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A5F] rounded-xl"
      >
        {inner}
      </a>
    );
  }

  return inner;
}

/**
 * Continuous right-to-left scrolling marquee of live security news cards (pauses cleanly on hover).
 */
export function SecurityNewsMarquee({
  items,
  title = "Live Security News & Ecosystem Briefings",
}: SecurityNewsMarqueeProps) {
  const capped = React.useMemo(() => items.slice(0, 10), [items]);
  if (capped.length === 0) return null;

  const loopItems = capped.length > 1 ? [...capped, ...capped] : capped;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Newspaper className="h-4 w-4 text-[#FF2A5F]" />
          <h2 className="text-sm font-bold text-foreground">
            {title} ({capped.length})
          </h2>
        </div>
        <span className="text-[11px] font-mono text-muted-foreground">
          Auto-scrolling • Hover card to pause
        </span>
      </div>

      <div className="graft-marquee relative w-full overflow-hidden py-1">
        <div
          className={
            capped.length > 1 ? "graft-marquee-track gap-3.5" : "flex gap-3.5"
          }
        >
          {loopItems.map((card, idx) => (
            <MarqueeArticleCard key={`${card.id}-${idx}`} card={card} />
          ))}
        </div>
      </div>
    </div>
  );
}
