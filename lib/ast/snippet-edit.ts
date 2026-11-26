/**
 * Strict single-span source edit used when a reviewed finding's proposed snippet is
 * applied to a file (Migration Studio pushes and Security Watch code updates).
 *
 * This is not an AST codemod (see .kiro/specs/source-codemods), but it never guesses:
 *   - the original snippet must occur exactly once in the file, so the edited span is
 *     unambiguous and every other character stays byte-identical;
 *   - for JS/TS files, the result is re-parsed with the TypeScript compiler and refused
 *     if it has more syntax errors than the original.
 */
import ts from "typescript";
import { SCANNABLE_SOURCE } from "@/lib/ast/source-scanner";

export type SnippetEditResult =
  | { ok: true; text: string; start: number; end: number }
  | { ok: false; reason: "no_change" | "not_found" | "ambiguous" | "parse_error" };

function scriptKindFor(path: string): ts.ScriptKind {
  const lower = path.toLowerCase();
  if (lower.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (lower.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (/\.(js|mjs|cjs)$/.test(lower)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/** Number of syntax errors the TypeScript parser reports for a file. */
export function countParseErrors(path: string, text: string): number {
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, scriptKindFor(path));
  const diags = (sf as unknown as { parseDiagnostics?: readonly ts.Diagnostic[] }).parseDiagnostics;
  return diags?.length ?? 0;
}

export function applyExactSnippetEdit(
  path: string,
  source: string,
  originalCode: string | null | undefined,
  proposedCode: string | null | undefined
): SnippetEditResult {
  if (!originalCode || proposedCode === null || proposedCode === undefined) return { ok: false, reason: "no_change" };
  if (originalCode === proposedCode) return { ok: false, reason: "no_change" };

  const start = source.indexOf(originalCode);
  if (start < 0) return { ok: false, reason: "not_found" };
  if (source.indexOf(originalCode, start + 1) >= 0) return { ok: false, reason: "ambiguous" };

  const end = start + originalCode.length;
  const text = source.slice(0, start) + proposedCode + source.slice(end);

  if (SCANNABLE_SOURCE.test(path) && countParseErrors(path, text) > countParseErrors(path, source)) {
    return { ok: false, reason: "parse_error" };
  }
  return { ok: true, text, start, end: start + proposedCode.length };
}
