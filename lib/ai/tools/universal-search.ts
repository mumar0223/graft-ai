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
  codeSnippet?: string;
  source?: "exa" | "serpapi";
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
      results: rawResults.map((r: Record<string, unknown>) => ({
        title: String(r.title || (mode === "news" ? "News Article" : "Web Reference")),
        url: String(r.url || ""),
        snippet: String(r.text || "").slice(0, 600),
        publishedDate: typeof r.publishedDate === "string" ? r.publishedDate : undefined,
        source: "exa" as const,
      })),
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
      results: rows.slice(0, limit).map((r: Record<string, unknown>) => ({
        title: String(r.title || "Web Reference"),
        url: String(r.link || ""),
        snippet: String(r.snippet || ""),
        publishedDate: typeof r.date === "string" ? r.date : undefined,
        source: "serpapi" as const,
      })),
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
      return { success: true, results: res.results };
    }
    if (res.error) errors.push(res.error);
  }

  return {
    success: false,
    error: errors[0] || `No web results found for "${query}".`,
  };
}
