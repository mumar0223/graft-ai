/**
 * Real JS/TS source analysis with the TypeScript compiler API.
 *
 * Framework-free and side-effect-free: it receives file text and returns imports and
 * deprecation rule hits found by walking the syntax tree. Nothing here edits code;
 * findings are reported for review (detection is kept separate from transformation).
 */
import ts from "typescript";

export const PARSER_VERSION = `typescript@${ts.version}`;

/** Extensions the scanner parses. */
export const SCANNABLE_SOURCE = /\.(ts|tsx|js|jsx|mjs|cjs|mts|cts)$/i;

export interface AstRuleHit {
  ruleId: string;
  /** Short label shown as the finding's symbol, e.g. "ReactDOM.render". */
  symbol: string;
  /** Version or release that deprecated the API. */
  deprecatedIn: string;
  /** What to use instead. */
  replacement: string;
  /** 1-based line of the matched node. */
  line: number;
  /** Source text of the matched node, capped for storage. */
  snippet: string;
}

export interface SourceFileScan {
  path: string;
  /** Bare package names this file imports, requires, or re-exports. */
  packages: string[];
  hits: AstRuleHit[];
}

export interface ScanContext {
  /** Major version of each declared dependency, used to gate version-specific rules. */
  dependencyMajors: Record<string, number>;
}

const SNIPPET_LIMIT = 300;

/**
 * Bare package name of a module specifier, or null for relative paths, absolute
 * paths, URLs, and Node built-ins. "@scope/pkg/sub" -> "@scope/pkg", "pkg/sub" -> "pkg".
 */
export function toPackageName(specifier: string): string | null {
  const spec = specifier.trim();
  if (!spec || spec.startsWith(".") || spec.startsWith("/") || spec.startsWith("#")) return null;
  // Package names never contain whitespace. Without this, "a /b" gave "a ", and
  // re-reading that gave "a" (found by the toPackageName idempotence property).
  if (/\s/.test(spec)) return null;
  if (spec.startsWith("node:") || /^[a-z]+:\/\//i.test(spec)) return null;
  const parts = spec.split("/");
  if (spec.startsWith("@")) {
    if (parts.length < 2 || !parts[0].slice(1) || !parts[1]) return null;
    return `${parts[0]}/${parts[1]}`;
  }
  return parts[0] || null;
}

function scriptKindFor(path: string): ts.ScriptKind {
  const lower = path.toLowerCase();
  if (lower.endsWith(".tsx")) return ts.ScriptKind.TSX;
  if (lower.endsWith(".jsx")) return ts.ScriptKind.JSX;
  if (/\.(js|mjs|cjs)$/.test(lower)) return ts.ScriptKind.JS;
  return ts.ScriptKind.TS;
}

/** Files under the Next.js App Router directory. */
function isAppRouterFile(path: string): boolean {
  return /^(src\/)?app\//.test(path.replace(/\\/g, "/"));
}

function stringLiteralText(node: ts.Node | undefined): string | null {
  return node && (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) ? node.text : null;
}

/**
 * Parses one file and returns its imported packages and rule hits.
 * Never throws: unparseable input yields whatever the error-tolerant parser recovers.
 */
export function scanSourceFile(path: string, text: string, ctx: ScanContext): SourceFileScan {
  const sf = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, scriptKindFor(path));
  const packages = new Set<string>();
  const hits: AstRuleHit[] = [];

  // Local names bound to react-dom's default/namespace import, and to its named `render`.
  const reactDomObjects = new Set<string>();
  const reactDomRenderNames = new Set<string>();
  const reactDomMajor = ctx.dependencyMajors["react-dom"] ?? ctx.dependencyMajors["react"] ?? 0;
  const appRouterFile = isAppRouterFile(path);

  const addHit = (node: ts.Node, hit: Omit<AstRuleHit, "line" | "snippet">) => {
    const start = node.getStart(sf);
    hits.push({
      ...hit,
      line: sf.getLineAndCharacterOfPosition(start).line + 1,
      snippet: text.slice(start, node.getEnd()).slice(0, SNIPPET_LIMIT),
    });
  };

  const recordSpecifier = (spec: string | null) => {
    if (!spec) return;
    const pkg = toPackageName(spec);
    if (pkg) packages.add(pkg);
  };

  // Pass 1: imports. Bindings must be known before calls are classified.
  for (const stmt of sf.statements) {
    if (ts.isImportDeclaration(stmt)) {
      const spec = stringLiteralText(stmt.moduleSpecifier);
      recordSpecifier(spec);

      if (spec === "react-dom" && stmt.importClause) {
        const clause = stmt.importClause;
        if (clause.name) reactDomObjects.add(clause.name.text);
        const bindings = clause.namedBindings;
        if (bindings && ts.isNamespaceImport(bindings)) reactDomObjects.add(bindings.name.text);
        if (bindings && ts.isNamedImports(bindings)) {
          for (const el of bindings.elements) {
            if ((el.propertyName ?? el.name).text === "render") reactDomRenderNames.add(el.name.text);
          }
        }
      }

      // Rule: next/router inside the App Router. It only works in the Pages Router.
      if (spec === "next/router" && appRouterFile) {
        addHit(stmt, {
          ruleId: "next/router-in-app-dir",
          symbol: "next/router",
          deprecatedIn: "Next.js 13+ App Router",
          replacement: "useRouter, usePathname, useSearchParams from next/navigation",
        });
      }
    } else if (ts.isExportDeclaration(stmt)) {
      recordSpecifier(stringLiteralText(stmt.moduleSpecifier));
    }
  }

  // Pass 2: walk every node for require(), import(), and deprecated calls.
  const visit = (node: ts.Node): void => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;

      if (ts.isIdentifier(callee) && callee.text === "require" && node.arguments.length === 1) {
        recordSpecifier(stringLiteralText(node.arguments[0]));
      } else if (callee.kind === ts.SyntaxKind.ImportKeyword && node.arguments.length >= 1) {
        recordSpecifier(stringLiteralText(node.arguments[0]));
      }

      // Rule: ReactDOM.render / render() from react-dom, removed in React 19, legacy since 18.
      const isLegacyRender =
        (ts.isPropertyAccessExpression(callee) &&
          callee.name.text === "render" &&
          ts.isIdentifier(callee.expression) &&
          reactDomObjects.has(callee.expression.text)) ||
        (ts.isIdentifier(callee) && reactDomRenderNames.has(callee.text));
      if (isLegacyRender && reactDomMajor >= 18) {
        addHit(node, {
          ruleId: "react/dom-render",
          symbol: "ReactDOM.render",
          deprecatedIn: "React 18 (removed in React 19)",
          replacement: "createRoot(container).render(element) from react-dom/client",
        });
      }
    }

    // Rule: new Buffer(), deprecated for security (DEP0005).
    if (ts.isNewExpression(node) && ts.isIdentifier(node.expression) && node.expression.text === "Buffer") {
      addHit(node, {
        ruleId: "node/new-buffer",
        symbol: "new Buffer()",
        deprecatedIn: "Node.js 10 (DEP0005)",
        replacement: "Buffer.from(), Buffer.alloc(), or Buffer.allocUnsafe()",
      });
    }

    ts.forEachChild(node, visit);
  };
  visit(sf);

  return { path, packages: Array.from(packages).sort(), hits };
}

/** Major version from a manifest constraint such as "^18.2.0" or "~5.1". */
export function majorFromConstraint(constraint: string): number {
  const match = /(\d+)(?:\.\d+)?/.exec(constraint);
  return match ? Number(match[1]) : 0;
}

export interface RepoAstSummary {
  parsedFiles: number;
  hits: Array<AstRuleHit & { path: string }>;
  /** Package name -> repository files that import it. */
  importersByPackage: Record<string, string[]>;
}

/** Combines per-file scans into repository totals. */
export function summarizeScans(scans: SourceFileScan[]): RepoAstSummary {
  const importersByPackage: Record<string, string[]> = {};
  const hits: RepoAstSummary["hits"] = [];
  for (const scan of scans) {
    for (const pkg of scan.packages) {
      (importersByPackage[pkg] ??= []).push(scan.path);
    }
    for (const hit of scan.hits) hits.push({ ...hit, path: scan.path });
  }
  return { parsedFiles: scans.length, hits, importersByPackage };
}
