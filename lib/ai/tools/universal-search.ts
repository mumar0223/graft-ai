/**
 * Universal Codebase Web Search Tool
 * Grounded across:
 * 1. Exa Search API (Code snippets, deep library docs, API migration recipes)
 * 2. SerpApi Google Search (General web, release notes, GitHub issues)
 * 
 * NO MOCK / FALLBACK DATA: Returns genuine error objects to the AI model
 * so the orchestrator can adapt, retry, or report exact service statuses.
 */

export interface SearchResultItem {
  title: string;
  url: string;
  snippet: string;
  codeSnippet?: string;
  source?: "exa" | "serpapi";
}

export type UniversalSearchResult =
  | { success: true; results: SearchResultItem[] }
  | { success: false; error: string };

export async function universalSearch(
  query: string,
  limit = 5
): Promise<UniversalSearchResult> {
  const exaKey = process.env.EXA_API_KEY;
  const serpapiKey = process.env.SERPAPI_API_KEY;

  if (!exaKey && !serpapiKey) {
    return {
      success: false,
      error: "Search service unavailable: neither EXA_API_KEY nor SERPAPI_API_KEY is configured in the environment.",
    };
  }

  const errors: string[] = [];

  // 1. Try Exa Search API if configured (Specialized for code & docs)
  if (exaKey) {
    try {
      const res = await fetch("https://api.exa.ai/search", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": exaKey,
        },
        body: JSON.stringify({
          query,
          numResults: limit,
          useAutoprompt: true,
          contents: {
            text: { maxCharacters: 1000 },
          },
        }),
      });

      if (res.ok) {
        const data = await res.json();
        if (data.results && Array.isArray(data.results) && data.results.length > 0) {
          return {
            success: true,
            results: data.results.map((r: any) => ({
              title: r.title || "Code Reference",
              url: r.url || "",
              snippet: r.text?.slice(0, 300) || "",
              source: "exa" as const,
            })),
          };
        }
      } else {
        const errText = await res.text().catch(() => "");
        errors.push(`Exa API returned ${res.status}: ${errText.slice(0, 150)}`);
      }
    } catch (err: any) {
      errors.push(`Exa request failed: ${err?.message || String(err)}`);
    }
  }

  // 2. Try SerpApi Google Search if configured
  if (serpapiKey) {
    try {
      const url = new URL("https://serpapi.com/search.json");
      url.searchParams.set("engine", "google");
      url.searchParams.set("q", query);
      url.searchParams.set("api_key", serpapiKey);
      url.searchParams.set("num", String(limit));

      const res = await fetch(url.toString());
      if (res.ok) {
        const data = await res.json();
        const organic = data.organic_results || [];
        if (organic.length > 0) {
          return {
            success: true,
            results: organic.slice(0, limit).map((r: any) => ({
              title: r.title || "Web Reference",
              url: r.link || "",
              snippet: r.snippet || "",
              source: "serpapi" as const,
            })),
          };
        }
      } else {
        const errText = await res.text().catch(() => "");
        errors.push(`SerpApi returned ${res.status}: ${errText.slice(0, 150)}`);
      }
    } catch (err: any) {
      errors.push(`SerpApi request failed: ${err?.message || String(err)}`);
    }
  }

  return {
    success: false,
    error: `Search failed for query "${query}": ${errors.join(" | ") || "No search results returned by provider."}`,
  };
}
