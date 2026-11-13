/**
 * Universal Web & News Search Tool
 * Grounded across:
 * 1. Exa Search API (Docs, code patterns, web articles, news category)
 * 2. SerpApi Google Search & Google News (General web, release notes, news, advisories)
 */

export type WebSearchMode = "code" | "general" | "news" | "docs";

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  publishedDate?: string;
  imageUrl?: string;
  thumbnailUrl?: string;
  publisher?: string;
  codeSnippet?: string;
  source?: "exa" | "serpapi";
}

function getSafeImageUrl(raw: unknown): string | undefined {
  if (typeof raw !== "string") return undefined;
  const trimmed = raw.trim();
  if (!/^https?:\/\//i.test(trimmed)) return undefined;
  return trimmed;
}

export function upgradeThumbnailUrl(url?: string): string | undefined {
  if (!url) return undefined;
  if (/lh\d+\.googleusercontent\.com/i.test(url) && /=[sw]\d+/i.test(url)) {
    return url.replace(/=[sw]\d+(-h\d+)?(-c)?/i, "=s600");
  }
  return url;
}

export function isLowResSerpThumbnail(url?: string): boolean {
  if (!url) return false;
  return /(?:encrypted-tbn\d*\.gstatic\.com|serpapi\.com\/searches\/.*thumbnail|lh\d+\.googleusercontent\.com\/.*=[sw]\d{1,3}(?:-|$)|[?&](?:w|width|sz)=(?:[1-9]\d?|1\d{2})(?:&|$))/i.test(
    url
  );
}

function isUsableCoverImage(url?: string): url is string {
  if (!url || !/^https?:\/\//i.test(url)) return false;
  if (isLowResSerpThumbnail(url)) return false;
  if (/(?:favicon|apple-touch-icon|1x1|spacer|pixel\.gif|\.ico(?:$|\?))/i.test(url)) {
    return false;
  }
  return true;
}

function extractMetaImageFromHtml(html: string, baseUrl: string): string | undefined {
  const keys = ["og:image:secure_url", "og:image", "twitter:image:src", "twitter:image"];
  const metaTags = html.match(/<meta\b[^>]*>/gi) ?? [];
  const foundByKey = new Map<string, string>();

  for (const tag of metaTags) {
    const attrKey =
      tag.match(/(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase() ?? "";
    if (!keys.includes(attrKey)) continue;
    const rawContent = tag.match(/content\s*=\s*["']([^"']+)["']/i)?.[1]?.trim();
    if (!rawContent || foundByKey.has(attrKey)) continue;
    try {
      const resolved = new URL(rawContent, baseUrl).toString();
      if (isUsableCoverImage(resolved)) {
        foundByKey.set(attrKey, resolved);
      }
    } catch {
      // Ignore malformed meta image URLs
    }
  }

  for (const key of keys) {
    const match = foundByKey.get(key);
    if (match) return match;
  }
  return undefined;
}

async function resolveHighResOgImage(articleUrl: string): Promise<string | undefined> {
  try {
    const parsed = new URL(articleUrl);
    if (!/^https?:$/i.test(parsed.protocol)) return undefined;
    if (/^(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])$/i.test(parsed.hostname)) {
      return undefined;
    }

    const res = await fetch(articleUrl, {
      signal: AbortSignal.timeout(2400),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; GraftSecurityBot/1.0)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
    });

    if (!res.ok) return undefined;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("text/html") && !contentType.includes("application/xhtml")) {
      return undefined;
    }

    let html = "";
    if (res.body) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      while (html.length < 48_000) {
        const { done, value } = await reader.read();
        if (done) break;
        html += decoder.decode(value, { stream: true });
        if (html.includes("</head>")) break;
      }
      void reader.cancel().catch(() => {});
    } else {
      html = (await res.text()).slice(0, 48_000);
    }

    return extractMetaImageFromHtml(html, res.url || articleUrl);
  } catch {
    return undefined;
  }
}

async function enrichNewsResultsWithHdImages(
  results: SearchResultItem[]
): Promise<SearchResultItem[]> {
  return Promise.all(
    results.map(async (item) => {
      // Priority 1 candidate: if we already have a usable full-res cover image (e.g. from Exa)
      if (isUsableCoverImage(item.imageUrl)) {
        return {
          ...item,
          thumbnailUrl: item.thumbnailUrl || item.imageUrl,
        };
      }

      const existingThumbnail = item.thumbnailUrl || item.imageUrl;
      const ogImage = item.url ? await resolveHighResOgImage(item.url) : undefined;

      if (ogImage) {
        return {
          ...item,
          // Priority 1: High-res Open Graph / Twitter card image
          imageUrl: ogImage,
          // Priority 2: Fallback thumbnail preserved
          thumbnailUrl: existingThumbnail || ogImage,
        };
      }

      // Priority 1 not found: preserve Priority 2 thumbnail (do not discard!)
      return {
        ...item,
        imageUrl: undefined,
        thumbnailUrl: existingThumbnail,
      };
    })
  );
}

function derivePublisherName(urlStr: string, explicitSource?: unknown): string | undefined {
  if (typeof explicitSource === "string" && explicitSource.trim()) {
    return explicitSource.trim();
  }
  if (explicitSource && typeof explicitSource === "object") {
    const name = (explicitSource as Record<string, unknown>).name;
    if (typeof name === "string" && name.trim()) return name.trim();
  }
  try {
    return new URL(urlStr).hostname.replace(/^www\./i, "");
  } catch {
    return undefined;
  }
}

export type UniversalSearchResult =
  | { success: true; results: SearchResultItem[] }
  | { success: false; error: string };

async function searchWithExa(
  query: string,
  limit: number,
  mode: WebSearchMode,
  apiKey: string
): Promise<{ results?: SearchResultItem[]; error?: string }> {
  try {
    const payload: Record<string, unknown> = {
      query,
      numResults: limit,
      useAutoprompt: true,
      contents: {
        text: { maxCharacters: 1200 },
      },
    };

    if (mode === "news") {
      payload.category = "news";
    }

    const res = await fetch("https://api.exa.ai/search", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return { error: `Search provider HTTP ${res.status}` };
    }

    const data = await res.json();
    const rawResults = Array.isArray(data?.results) ? data.results : [];
    if (rawResults.length === 0) return {};

    return {
      results: rawResults.map((r: Record<string, unknown>) => {
        const resultUrl = String(r.url || "");
        const safeExaImg = getSafeImageUrl(r.image);
        return {
          title: String(r.title || (mode === "news" ? "News Article" : "Web Reference")),
          url: resultUrl,
          snippet: String(r.text || "").slice(0, 600),
          publishedDate: typeof r.publishedDate === "string" ? r.publishedDate : undefined,
          imageUrl: safeExaImg,
          thumbnailUrl: safeExaImg,
          publisher: derivePublisherName(resultUrl, r.author),
          source: "exa" as const,
        };
      }),
    };
  } catch {
    return { error: "Exa search request timed out or failed." };
  }
}

async function searchWithSerpApi(
  query: string,
  limit: number,
  mode: WebSearchMode,
  apiKey: string
): Promise<{ results?: SearchResultItem[]; error?: string }> {
  try {
    const url = new URL("https://serpapi.com/search.json");
    url.searchParams.set("engine", "google");
    url.searchParams.set("q", query);
    url.searchParams.set("api_key", apiKey);
    url.searchParams.set("num", String(limit));
    if (mode === "news") {
      url.searchParams.set("tbm", "nws");
    }

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      return { error: `Search provider HTTP ${res.status}` };
    }

    const data = await res.json();
    const rows =
      mode === "news" && Array.isArray(data?.news_results) && data.news_results.length > 0
        ? data.news_results
        : Array.isArray(data?.organic_results)
        ? data.organic_results
        : [];

    if (rows.length === 0) return {};

    return {
      results: rows.slice(0, limit).map((r: Record<string, unknown>) => {
        const resultUrl = String(r.link || "");
        const rawThumbnail =
          getSafeImageUrl(r.thumbnail) || getSafeImageUrl(r.thumbnail_small);
        const upgradedThumbnail = upgradeThumbnailUrl(rawThumbnail);
        const isCover = isUsableCoverImage(rawThumbnail);

        return {
          title: String(r.title || "Web Reference"),
          url: resultUrl,
          snippet: String(r.snippet || ""),
          publishedDate: typeof r.date === "string" ? r.date : undefined,
          imageUrl: isCover ? rawThumbnail : undefined,
          thumbnailUrl: upgradedThumbnail || rawThumbnail,
          publisher: derivePublisherName(resultUrl, r.source),
          source: "serpapi" as const,
        };
      }),
    };
  } catch {
    return { error: "Web search request timed out or failed." };
  }
}

export async function universalSearch(
  query: string,
  limit = 5,
  mode: WebSearchMode = "code"
): Promise<UniversalSearchResult> {
  const exaKey = process.env.EXA_API_KEY;
  const serpapiKey = process.env.SERPAPI_API_KEY;

  if (!exaKey && !serpapiKey) {
    return {
      success: false,
      error: "Live web search is not currently configured.",
    };
  }

  const safeLimit = Math.min(Math.max(limit, 1), 10);
  const errors: string[] = [];

  // For live news / general web queries, prioritize SerpApi when available, otherwise Exa
  const providers =
    mode === "news" || mode === "general"
      ? [
          ...(serpapiKey ? [() => searchWithSerpApi(query, safeLimit, mode, serpapiKey)] : []),
          ...(exaKey ? [() => searchWithExa(query, safeLimit, mode, exaKey)] : []),
        ]
      : [
          ...(exaKey ? [() => searchWithExa(query, safeLimit, mode, exaKey)] : []),
          ...(serpapiKey ? [() => searchWithSerpApi(query, safeLimit, mode, serpapiKey)] : []),
        ];

  for (const runProvider of providers) {
    const res = await runProvider();
    if (res.results && res.results.length > 0) {
      const finalResults =
        mode === "news" ? await enrichNewsResultsWithHdImages(res.results) : res.results;
      return { success: true, results: finalResults };
    }
    if (res.error) errors.push(res.error);
  }

  return {
    success: false,
    error: errors[0] || `No web results found for "${query}".`,
  };
}
