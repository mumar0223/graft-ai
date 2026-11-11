import * as React from "react";
import {
  createHighlighterCore,
  type GrammarState,
  type HighlighterCore,
} from "shiki/core";
import { createJavaScriptRegexEngine } from "shiki/engine/javascript";

// Lazy-loaded language bundles (each loads on first use)
const languages = {
  bash: () => import("shiki/langs/shellscript.mjs"),
  css: () => import("shiki/langs/css.mjs"),
  diff: () => import("shiki/langs/diff.mjs"),
  docker: () => import("shiki/langs/docker.mjs"),
  dockerfile: () => import("shiki/langs/dockerfile.mjs"),
  go: () => import("shiki/langs/go.mjs"),
  graphql: () => import("shiki/langs/graphql.mjs"),
  html: () => import("shiki/langs/html.mjs"),
  javascript: () => import("shiki/langs/javascript.mjs"),
  json: () => import("shiki/langs/json.mjs"),
  jsx: () => import("shiki/langs/jsx.mjs"),
  markdown: () => import("shiki/langs/markdown.mjs"),
  prisma: () => import("shiki/langs/prisma.mjs"),
  python: () => import("shiki/langs/python.mjs"),
  rust: () => import("shiki/langs/rust.mjs"),
  scss: () => import("shiki/langs/scss.mjs"),
  sql: () => import("shiki/langs/sql.mjs"),
  tsx: () => import("shiki/langs/tsx.mjs"),
  typescript: () => import("shiki/langs/typescript.mjs"),
  yaml: () => import("shiki/langs/yaml.mjs"),
};

const aliases: Record<string, keyof typeof languages> = {
  cjs: "javascript",
  cts: "typescript",
  golang: "go",
  gql: "graphql",
  js: "javascript",
  json5: "json",
  jsonc: "json",
  md: "markdown",
  mdx: "markdown",
  mjs: "javascript",
  mts: "typescript",
  patch: "diff",
  py: "python",
  rs: "rust",
  sh: "bash",
  shell: "bash",
  shellscript: "bash",
  ts: "typescript",
  yml: "yaml",
  zsh: "bash",
};

let highlighter: Promise<HighlighterCore> | undefined;

function getHighlighter() {
  highlighter ??= createHighlighterCore({
    themes: [import("shiki/themes/tokyo-night.mjs")],
    langs: [],
    engine: createJavaScriptRegexEngine({ forgiving: true }),
  });

  return highlighter;
}

export function resolveHighlighterLanguage(language: string): string | null {
  const name = (language || "").toLowerCase().trim();
  if (!name) return null;
  if (name === "ansi") return name;
  if (name in languages) return name as keyof typeof languages;
  return aliases[name] ?? null;
}

// Loads a language and returns a highlighter wrapper, or null if unsupported.
export async function loadHighlighter(language: string) {
  const lang = resolveHighlighterLanguage(language);
  if (!lang) return null;

  const shiki = await getHighlighter();

  if (lang !== "ansi" && !shiki.getLoadedLanguages().includes(lang)) {
    await shiki.loadLanguage(languages[lang as keyof typeof languages]);
  }

  return {
    lang,
    highlight(code: string, state?: GrammarState) {
      const tokenize = (text: string) =>
        shiki.codeToTokens(text, {
          lang,
          theme: "tokyo-night",
          grammarState: state,
        }).tokens;

      const tokens =
        lang === "ansi"
          ? code.split("\n").flatMap((line) => tokenize(line))
          : tokenize(code);

      return {
        lines: tokens.map((line) =>
          line.map((token, index) => (
            <span
              key={index}
              style={{
                color: token.color || "#E2E8F0",
                fontStyle: token.fontStyle === 1 ? "italic" : undefined,
                fontWeight: token.fontStyle === 2 ? 600 : undefined,
                textDecoration: token.fontStyle === 4 ? "underline" : undefined,
              }}
            >
              {token.content}
            </span>
          ))
        ),
        state: shiki.getLastGrammarState(tokens),
      };
    },
  };
}

// Returns one React node array per line, or null for an unlisted language.
export async function highlightCode(code: string, language: string) {
  const hl = await loadHighlighter(language);
  return hl ? hl.highlight(code).lines : null;
}
