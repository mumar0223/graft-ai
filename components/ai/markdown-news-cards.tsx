"use client";

import * as React from "react";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Newspaper,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
} from "lucide-react";

export interface MarkdownNewsCardItem {
  id?: string;
  cardType?: "NEWS" | "RELEASE_ADVISORY";
  packageName?: string;
  title: string;
  summary?: string;
  severity?: string;
  avoidVersions?: string;
  action?: string;
  recommendedVersion?: string | null;
  source?: string;
  publishedAt?: string | null;
  url?: string | null;
  imageUrl?: string | null;
  thumbnailUrl?: string | null;
}

interface ParsedNewsCardsPayload {
  title?: string;
  newsItems: MarkdownNewsCardItem[];
  advisoryItems: MarkdownNewsCardItem[];
}

function getSafeExternalUrl(raw?: string | null): string | null {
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

function parseNewsCardsPayload(rawJson: string): ParsedNewsCardsPayload | null {
  try {
    const cleaned = rawJson.trim();
    if (!cleaned) return null;
    const raw = JSON.parse(cleaned) as unknown;

    let itemsRaw: unknown[] = [];
    let title: string | undefined;

    if (Array.isArray(raw)) {
      itemsRaw = raw;
    } else if (raw && typeof raw === "object") {
      const obj = raw as Record<string, unknown>;
      if (typeof obj.title === "string" && obj.title.trim()) {
        title = obj.title.trim();
      }
      if (Array.isArray(obj.items)) {
        itemsRaw = obj.items;
      } else if (Array.isArray(obj.cards)) {
        itemsRaw = obj.cards;
      } else if (Array.isArray(obj.news)) {
        itemsRaw = obj.news;
      }
    }

    const newsItems: MarkdownNewsCardItem[] = [];
    const advisoryItems: MarkdownNewsCardItem[] = [];

    for (const entry of itemsRaw) {
      if (!entry || typeof entry !== "object") continue;
      const rec = entry as Record<string, unknown>;
      const itemTitle = typeof rec.title === "string" ? rec.title.trim() : "";
      if (!itemTitle) continue;

      const rawCardType =
        typeof rec.cardType === "string" ? rec.cardType.toUpperCase().trim() : "";
      const imageUrl = getSafeExternalUrl(
        typeof rec.imageUrl === "string" ? rec.imageUrl : null
      );
      const thumbnailUrl = getSafeExternalUrl(
        typeof rec.thumbnailUrl === "string"
          ? rec.thumbnailUrl
          : typeof rec.thumbnail === "string"
            ? rec.thumbnail
            : typeof rec.thumbnail_small === "string"
              ? rec.thumbnail_small
              : null
      );
      const sev = typeof rec.severity === "string" ? rec.severity.toUpperCase().trim() : undefined;

      const hasAnyVisual = Boolean(imageUrl || thumbnailUrl);
      const isExplicitNews =
        rawCardType === "NEWS" ||
        (rawCardType !== "RELEASE_ADVISORY" &&
          (sev === "NEWS" || hasAnyVisual || /news|blog|article/i.test(String(rec.source || ""))));

      const item: MarkdownNewsCardItem = {
        id: typeof rec.id === "string" ? rec.id : undefined,
        cardType: isExplicitNews ? "NEWS" : "RELEASE_ADVISORY",
        packageName: typeof rec.packageName === "string" ? rec.packageName.trim() : undefined,
        title: itemTitle,
        summary: typeof rec.summary === "string" ? rec.summary.trim() : undefined,
        severity: sev,
        avoidVersions:
          typeof rec.avoidVersions === "string" ? rec.avoidVersions.trim() : undefined,
        action: typeof rec.action === "string" ? rec.action.toUpperCase().trim() : undefined,
        recommendedVersion:
          typeof rec.recommendedVersion === "string" ? rec.recommendedVersion.trim() : null,
        source: typeof rec.source === "string" ? rec.source.trim() : undefined,
        publishedAt: typeof rec.publishedAt === "string" ? rec.publishedAt.trim() : null,
        url: getSafeExternalUrl(typeof rec.url === "string" ? rec.url : null),
        imageUrl: imageUrl || (!thumbnailUrl ? null : undefined),
        thumbnailUrl: thumbnailUrl || null,
      };

      if (item.cardType === "NEWS") {
        if (newsItems.length < 5) newsItems.push(item);
      } else {
        if (advisoryItems.length < 5) advisoryItems.push(item);
      }
    }

    if (newsItems.length === 0 && advisoryItems.length === 0) return null;
    return { title, newsItems, advisoryItems };
  } catch {
    return null;
  }
}

export function NewsCardsSkeleton() {
  return (
    <div className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] p-4 space-y-3 animate-pulse select-none">
      <div className="flex items-center gap-2 text-xs font-mono text-zinc-400">
        <Newspaper className="h-4 w-4 text-[#FF2A5F]" />
        <span>Loading verified news &amp; security advisory cards...</span>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div className="h-36 rounded-xl border border-[#28192D] bg-[#140D18]/80" />
        <div className="h-36 rounded-xl border border-[#28192D] bg-[#140D18]/80" />
      </div>
    </div>
  );
}

function getSeverityBadgeClass(severity?: string): string {
  switch (severity) {
    case "CRITICAL":
      return "border-[#FF2A5F]/45 bg-[#FF2A5F]/15 text-[#FF6B8E]";
    case "HIGH":
      return "border-amber-500/45 bg-amber-500/15 text-amber-300";
    case "MODERATE":
      return "border-yellow-500/40 bg-yellow-500/15 text-yellow-300";
    default:
      return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  }
}

function formatDateLabel(raw?: string | null): string | null {
  if (!raw) return null;
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return raw.slice(0, 14);
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function isLowResThumbnail(url?: string | null): boolean {
  if (!url) return false;
  return /(?:encrypted-tbn\d*\.gstatic\.com|serpapi\.com\/searches\/.*thumbnail|lh\d+\.googleusercontent\.com\/.*=[sw]\d{1,3}(?:-|$)|[?&](?:w|width|sz)=(?:[1-9]\d?|1\d{2})(?:&|$))/i.test(
    url
  );
}

function upgradeThumbnailUrl(url?: string | null): string | undefined {
  if (!url) return undefined;
  if (/lh\d+\.googleusercontent\.com/i.test(url) && /=[sw]\d+/i.test(url)) {
    return url.replace(/=[sw]\d+(-h\d+)?(-c)?/i, "=s600");
  }
  return url;
}

function ChatNewsImageCard({ item }: { item: MarkdownNewsCardItem }) {
  const [highResFailed, setHighResFailed] = React.useState(false);
  const [thumbFailed, setThumbFailed] = React.useState(false);

  const safeUrl = getSafeExternalUrl(item.url);
  const dateLabel = formatDateLabel(item.publishedAt);

  // 3-Tier Image Cascade:
  // Priority 1: High-res cover image
  // Priority 2: Fallback thumbnail with ambient framing (crisp, not stretched)
  // Priority 3: Obsidian / crimson editorial card
  const isDirectLowRes = isLowResThumbnail(item.imageUrl);
  const rawHighRes = !isDirectLowRes ? item.imageUrl : null;
  const rawThumbnail =
    upgradeThumbnailUrl(item.thumbnailUrl) ||
    item.thumbnailUrl ||
    (isDirectLowRes ? upgradeThumbnailUrl(item.imageUrl) || item.imageUrl : null);

  const safeHighRes = !highResFailed ? getSafeExternalUrl(rawHighRes) : null;
  const safeThumb = !thumbFailed ? getSafeExternalUrl(rawThumbnail) : null;

  const body = (
    <div className="w-[210px] sm:w-[235px] shrink-0 h-full rounded-xl border border-[#28192D] bg-[#140D18]/95 hover:border-[#FF2A5F]/55 hover:bg-[#19101E] transition-all overflow-hidden flex flex-col justify-between group">
      <div>
        {safeHighRes ? (
          // Priority 1: Full-bleed High-Res Cover
          <div className="relative aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={safeHighRes}
              alt={item.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setHighResFailed(true)}
              onLoad={(e) => {
                if (e.currentTarget.naturalWidth > 0 && e.currentTarget.naturalWidth < 180) {
                  setHighResFailed(true);
                }
              }}
              className="h-full w-full object-cover object-top group-hover:scale-[1.03] transition-transform duration-300"
            />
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
              alt={item.title}
              loading="lazy"
              referrerPolicy="no-referrer"
              onError={() => setThumbFailed(true)}
              className="relative z-10 max-h-[82%] max-w-[85%] object-contain rounded-md drop-shadow-md group-hover:scale-105 transition-transform duration-300"
            />
          </div>
        ) : (
          // Priority 3: Obsidian / Crimson Editorial Card
          <div className="relative aspect-[1.9/1] w-full bg-gradient-to-br from-[#1A0E1B] via-[#120A16] to-[#09060C] border-b border-[#28192D] overflow-hidden">
            <div className="h-full w-full p-3 flex flex-col justify-between bg-[radial-gradient(circle_at_top_right,rgba(255,42,95,0.2),transparent_60%)]">
              <div className="flex items-center justify-between gap-1.5">
                <span className="inline-flex items-center gap-1 rounded border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 px-1.5 py-0.5 text-[9.5px] font-mono font-bold text-[#FF6B8E]">
                  <Newspaper className="h-2.5 w-2.5" />
                  NEWS
                </span>
                {item.packageName && (
                  <span className="rounded border border-white/10 bg-white/5 px-1.5 py-0.5 text-[9.5px] font-mono text-zinc-200 truncate max-w-[100px]">
                    {item.packageName}
                  </span>
                )}
              </div>
              <span className="text-[10px] font-mono text-zinc-400 truncate">
                {item.source || "Security Briefing"}
              </span>
            </div>
          </div>
        )}

        <div className="p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[10px] font-mono text-zinc-500">
            <span className="truncate">{item.source || "News"}</span>
            {dateLabel && <span className="shrink-0">{dateLabel}</span>}
          </div>
          <div className="text-xs font-bold text-white group-hover:text-[#FF6B8E] transition-colors line-clamp-2 leading-snug">
            {item.title}
          </div>
        </div>
      </div>

      <div className="px-3 pb-2.5 pt-1.5 border-t border-white/5 flex items-center justify-between text-[10px] font-mono">
        {item.packageName ? (
          <span className="text-zinc-400 truncate max-w-[110px]">{item.packageName}</span>
        ) : (
          <span />
        )}
        <span className="inline-flex items-center gap-0.5 text-sky-400 group-hover:text-sky-300 font-semibold shrink-0">
          Read News <ChevronRight className="h-3 w-3" />
        </span>
      </div>
    </div>
  );

  if (safeUrl) {
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A5F] rounded-xl"
      >
        {body}
      </a>
    );
  }

  return body;
}

function ChatAdvisoryCard({ item }: { item: MarkdownNewsCardItem }) {
  const safeUrl = getSafeExternalUrl(item.url);

  const body = (
    <div className="w-[240px] sm:w-[265px] shrink-0 h-full rounded-xl border border-[#28192D] bg-[#140D18]/95 hover:border-[#FF2A5F]/55 hover:bg-[#19101E] p-3.5 transition-all flex flex-col justify-between gap-2.5 group">
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span
            className={`rounded border px-1.5 py-0.5 text-[10px] font-mono font-bold ${getSeverityBadgeClass(
              item.severity
            )}`}
          >
            {item.severity || "ADVISORY"}
          </span>
          <span className="text-[10px] font-mono text-zinc-500 truncate max-w-[130px]">
            {item.source || "GitHub Security Advisory"}
          </span>
        </div>

        <div className="text-xs font-bold font-mono text-white group-hover:text-[#FF6B8E] transition-colors line-clamp-2">
          {item.packageName && !item.title.startsWith(item.packageName)
            ? `${item.packageName}: ${item.title}`
            : item.title}
        </div>

        {item.summary && (
          <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed font-sans">
            {item.summary}
          </p>
        )}
      </div>

      <div className="pt-2 border-t border-white/5 space-y-1.5 text-[10px] font-mono">
        {item.avoidVersions && (
          <div className="truncate text-rose-300">
            Avoid: <span className="font-semibold">{item.avoidVersions}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2">
          {(item.action === "UPGRADE" || item.action === "DOWNGRADE") &&
          item.recommendedVersion ? (
            <span
              className={`inline-flex items-center gap-1 font-semibold truncate ${
                item.action === "UPGRADE" ? "text-emerald-400" : "text-amber-300"
              }`}
            >
              {item.action === "UPGRADE" ? (
                <TrendingUp className="h-3 w-3 shrink-0" />
              ) : (
                <TrendingDown className="h-3 w-3 shrink-0" />
              )}
              {item.action}: {item.recommendedVersion}
            </span>
          ) : (
            <span className="text-zinc-500">{item.packageName || "Security"}</span>
          )}

          {safeUrl && (
            <span className="inline-flex items-center gap-1 text-zinc-300 group-hover:text-white shrink-0">
              Read Advisory <ExternalLink className="h-3 w-3" />
            </span>
          )}
        </div>
      </div>
    </div>
  );

  if (safeUrl) {
    return (
      <a
        href={safeUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="block h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-[#FF2A5F] rounded-xl"
      >
        {body}
      </a>
    );
  }

  return body;
}

function CardCarouselSection({
  title,
  icon,
  count,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  count: number;
  children: React.ReactNode;
}) {
  const scrollerRef = React.useRef<HTMLDivElement>(null);

  const scrollByCards = (dir: -1 | 1) => {
    if (!scrollerRef.current) return;
    scrollerRef.current.scrollBy({
      left: dir * 240,
      behavior: "smooth",
    });
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-white">
          {icon}
          <span>
            {title} ({count})
          </span>
        </div>

        {count > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label={`Previous ${title}`}
              className="cursor-pointer h-6 w-6 rounded-md border border-[#28192D] bg-[#140D18] hover:border-[#FF2A5F]/50 text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label={`Next ${title}`}
              className="cursor-pointer h-6 w-6 rounded-md border border-[#28192D] bg-[#140D18] hover:border-[#FF2A5F]/50 text-zinc-300 hover:text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      <div
        ref={scrollerRef}
        className="flex gap-2.5 overflow-x-auto pb-1.5 snap-x snap-mandatory scroll-smooth"
      >
        {children}
      </div>
    </div>
  );
}

/**
 * Renders separate clickable News (with images, max 5) and Advisory (Security-page style, max 5)
 * horizontal carousel sections inside AI Studio and Sidebar AI responses.
 */
export function InlineMarkdownNewsCards({
  rawJson,
  isStreaming,
}: {
  rawJson: string;
  isStreaming?: boolean;
}) {
  const parsed = React.useMemo(() => parseNewsCardsPayload(rawJson), [rawJson]);

  if (!parsed) {
    if (isStreaming) {
      return <NewsCardsSkeleton />;
    }
    return (
      <div className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] p-3 text-xs font-mono text-zinc-400">
        <div className="flex items-center gap-1.5 text-amber-400 mb-1.5">
          <AlertTriangle className="h-3.5 w-3.5" />
          <span>Advisory News Payload (Raw JSON)</span>
        </div>
        <pre className="overflow-x-auto text-[11px] text-zinc-300">
          <code>{rawJson}</code>
        </pre>
      </div>
    );
  }

  return (
    <div className="my-3 rounded-xl border border-[#28192D] bg-[#0E0812] p-3.5 space-y-4">
      {parsed.newsItems.length > 0 && (
        <CardCarouselSection
          title="Security News Articles"
          icon={<Newspaper className="h-3.5 w-3.5 text-[#FF2A5F]" />}
          count={parsed.newsItems.length}
        >
          {parsed.newsItems.map((item, idx) => (
            <div key={item.id || `news-${idx}-${item.title}`} className="snap-start">
              <ChatNewsImageCard item={item} />
            </div>
          ))}
        </CardCarouselSection>
      )}

      {parsed.advisoryItems.length > 0 && (
        <CardCarouselSection
          title="Security Advisories & Releases"
          icon={<ShieldAlert className="h-3.5 w-3.5 text-[#FF2A5F]" />}
          count={parsed.advisoryItems.length}
        >
          {parsed.advisoryItems.map((item, idx) => (
            <div key={item.id || `adv-${idx}-${item.title}`} className="snap-start">
              <ChatAdvisoryCard item={item} />
            </div>
          ))}
        </CardCarouselSection>
      )}
    </div>
  );
}
