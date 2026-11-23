import { CommandExitError, Sandbox } from "@e2b/code-interpreter";
import { generateText } from "ai";
import { withAiRetry } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import ts from "typescript";

export interface SandboxCandidateFile {
  path: string;
  content: string;
}

export interface E2BVerificationResult {
  ok: boolean;
  attempts: number;
  passed: boolean;
  verifiedFiles: SandboxCandidateFile[];
  logs: string[];
  error?: string;
  badge?: string;
  exitCode?: number;
  stderr?: string;
  stdout?: string;
  failedFiles?: string[];
  durationMs: number;
}

export interface IsolatedCheckResult {
  ok: boolean;
  exitCode: number;
  stdout: string;
  stderr: string;
  passed: boolean;
  logs: string[];
}

type Ecosystem = "node" | "python" | "rust" | "go";

interface CommandOutcome {
  exitCode: number;
  stdout: string;
  stderr: string;
}

const REPO_ROOT = "/home/user/repo";
const SCRATCH_ROOT = "/home/user/workspace";
const TOOL_DIR = "/home/user/.graft";
const MANIFEST_PATH = `${TOOL_DIR}/manifest.json`;
const NODE_CHECK_PATH = `${TOOL_DIR}/check-node.cjs`;
const PYTHON_CHECK_PATH = `${TOOL_DIR}/check-python.py`;
const TS_PREFIX = `${TOOL_DIR}/ts`;
/** Pin the in-VM parser to the same TypeScript version the host uses. */
const TYPESCRIPT_VERSION = ts.version;

/** Exit codes that mean the sandbox could not run the check at all. AI repair cannot fix these. */
const INFRA_EXIT_CODES = new Set([3, 126, 127]);
const MAX_CANDIDATE_FILES = 50;
const MAX_OUTPUT_CHARS = 4000;

const NODE_SOURCE_EXT = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs)$/i;
const TS_PARSE_EXT = /\.(ts|tsx|mts|cts|jsx)$/i;

// Runs inside the micro-VM. Parses candidates without executing them and exits 1 on any diagnostic.
const NODE_CHECK_SCRIPT = String.raw`const fs = require("fs");
const path = require("path");
const { spawnSync } = require("child_process");
const manifest = JSON.parse(fs.readFileSync(process.argv[2], "utf8"));
const tsPath = process.argv[3];
const needsTs = manifest.files.some((f) => /\.(ts|tsx|mts|cts|jsx)$/i.test(f));
let ts = null;
if (needsTs) {
  try { ts = require(tsPath); } catch (e) {
    console.error("TypeScript parser unavailable in sandbox.");
    process.exit(3);
  }
}
const errors = [];
let checked = 0;
for (const rel of manifest.files) {
  const lower = rel.toLowerCase();
  const isJson = lower.endsWith(".json");
  const isTs = /\.(ts|tsx|mts|cts|jsx)$/.test(lower);
  const isJs = /\.(js|mjs|cjs)$/.test(lower);
  if (!isJson && !isTs && !isJs) continue;
  const abs = path.join(manifest.root, rel);
  let text;
  try { text = fs.readFileSync(abs, "utf8"); } catch { errors.push(rel + ": file missing in sandbox"); continue; }
  checked++;
  if (isJson) {
    try { JSON.parse(text); } catch (e) { errors.push(rel + ": invalid JSON (" + e.message + ")"); }
    continue;
  }
  if (isTs) {
    const kind = lower.endsWith(".tsx") ? ts.ScriptKind.TSX : lower.endsWith(".jsx") ? ts.ScriptKind.JSX : ts.ScriptKind.TS;
    const sf = ts.createSourceFile(rel, text, ts.ScriptTarget.Latest, true, kind);
    for (const d of sf.parseDiagnostics || []) {
      const pos = sf.getLineAndCharacterOfPosition(d.start || 0);
      errors.push(rel + "(" + (pos.line + 1) + "," + (pos.character + 1) + "): " + ts.flattenDiagnosticMessageText(d.messageText, " "));
    }
    continue;
  }
  const r = spawnSync(process.execPath, ["--check", abs], { encoding: "utf8" });
  if (r.status !== 0) errors.push(rel + ": " + String(r.stderr || "syntax error").trim().split("\n").slice(0, 6).join(" "));
}
if (errors.length) { console.error(errors.slice(0, 50).join("\n")); process.exit(1); }
console.log("Verified " + checked + " Node/TypeScript candidate file(s): 0 syntax errors.");
`;

// Runs inside the micro-VM. compile() parses Python source without executing it.
const PYTHON_CHECK_SCRIPT = String.raw`import json, os, sys
m = json.load(open(sys.argv[1], encoding="utf-8"))
errors = []
checked = 0
try:
    import tomllib
except Exception:
    tomllib = None
for rel in m["files"]:
    lower = rel.lower()
    path = os.path.join(m["root"], rel)
    if lower.endswith(".py"):
        checked += 1
        try:
            compile(open(path, encoding="utf-8").read(), rel, "exec")
        except SyntaxError as e:
            errors.append(f"{rel}({e.lineno},{e.offset}): {e.msg}")
        except Exception as e:
            errors.append(f"{rel}: {type(e).__name__}")
    elif lower.endswith("pyproject.toml") and tomllib is not None:
        checked += 1
        try:
            tomllib.loads(open(path, encoding="utf-8").read())
        except Exception as e:
            errors.append(f"{rel}: invalid TOML ({e})")
if errors:
    print("\n".join(errors[:50]), file=sys.stderr)
    sys.exit(1)
print(f"Verified {checked} Python candidate file(s): 0 syntax errors.")
`;

/**
 * Normalizes a repository-relative candidate path and rejects traversal,
 * absolute paths, drive letters, and control characters.
 */
function normalizeCandidatePath(raw: string): string | null {
  if (!raw || raw.length > 512 || /[\u0000-\u001f]/.test(raw)) return null;
  const unified = raw.replace(/\\/g, "/").trim();
  if (/^[a-zA-Z]:/.test(unified) || unified.startsWith("~")) return null;
  const segments = unified.split("/").filter((s) => s !== "" && s !== ".");
  if (segments.length === 0 || segments.some((s) => s === "..")) return null;
  return segments.join("/");
}

function validateCandidates(files: SandboxCandidateFile[]): {
  files: SandboxCandidateFile[];
  invalid: string[];
  originalPaths: Map<string, string>;
} {
  const valid: SandboxCandidateFile[] = [];
  const invalid: string[] = [];
  const originalPaths = new Map<string, string>();
  for (const file of files) {
    const normalized = normalizeCandidatePath(file.path);
    if (normalized) {
      valid.push({ path: normalized, content: file.content });
      originalPaths.set(normalized, file.path);
    } else {
      invalid.push(String(file.path).slice(0, 120));
    }
  }
  return { files: valid, invalid, originalPaths };
}

/** Returns files keyed by the caller's original path strings so map lookups stay stable. */
function restorePaths(
  files: SandboxCandidateFile[],
  originalPaths: Map<string, string>,
): SandboxCandidateFile[] {
  return files.map((f) => ({ path: originalPaths.get(f.path) ?? f.path, content: f.content }));
}

function redact(text: string, secrets: Array<string | null | undefined>): string {
  let out = text;
  for (const secret of secrets) {
    if (secret && secret.length >= 6) out = out.split(secret).join("[REDACTED]");
  }
  out = out.replace(/https:\/\/[^@\s/]+@github\.com/g, "https://github.com");
  return out.length > MAX_OUTPUT_CHARS ? `${out.slice(0, MAX_OUTPUT_CHARS)}…` : out;
}

function detectEcosystems(files: SandboxCandidateFile[]): Ecosystem[] {
  const paths = files.map((f) => f.path.toLowerCase());
  const found: Ecosystem[] = [];
  if (paths.some((p) => p.endsWith("package.json") || NODE_SOURCE_EXT.test(p))) found.push("node");
  if (paths.some((p) => p.endsWith(".py") || p.endsWith("requirements.txt") || p.endsWith("pyproject.toml"))) found.push("python");
  if (paths.some((p) => p.endsWith(".rs") || p.endsWith("cargo.toml"))) found.push("rust");
  if (paths.some((p) => p.endsWith(".go") || p.endsWith("go.mod"))) found.push("go");
  return found;
}

/** Fixed command strings only. Candidate paths travel through the manifest file, never the shell. */
function getEcosystemCommand(ecosystem: Ecosystem, files: SandboxCandidateFile[]): string {
  if (ecosystem === "python") {
    return `python3 ${PYTHON_CHECK_PATH} ${MANIFEST_PATH}`;
  }
  if (ecosystem === "rust") {
    return [
      `[ -f Cargo.toml ] || { echo "Cargo.toml not found at the repository root; Rust verification needs the cloned repository." >&2; exit 3; }`,
      `command -v cargo >/dev/null 2>&1 || { echo "cargo toolchain is not available in the sandbox image." >&2; exit 3; }`,
      `cargo check --quiet`,
    ].join(" && ");
  }
  if (ecosystem === "go") {
    return [
      `[ -f go.mod ] || { echo "go.mod not found at the repository root; Go verification needs the cloned repository." >&2; exit 3; }`,
      `command -v go >/dev/null 2>&1 || { echo "Go toolchain is not available in the sandbox image." >&2; exit 3; }`,
      `go vet ./...`,
    ].join(" && ");
  }
  const needsTs = files.some((f) => TS_PARSE_EXT.test(f.path));
  const install = needsTs
    ? `if [ ! -d ${TS_PREFIX}/node_modules/typescript ]; then npm install --prefix ${TS_PREFIX} typescript@${TYPESCRIPT_VERSION} --no-audit --no-fund --silent >/dev/null 2>&1 || { echo "TypeScript parser could not be installed in the sandbox." >&2; exit 3; }; fi; `
    : "";
  return `${install}node ${NODE_CHECK_PATH} ${MANIFEST_PATH} ${TS_PREFIX}/node_modules/typescript`;
}

/** E2B SDK v2 throws CommandExitError on non-zero exit; convert it back into a result. */
async function runSandboxCommand(
  sbx: Sandbox,
  cmd: string,
  opts: { cwd?: string; envs?: Record<string, string>; timeoutMs?: number } = {},
): Promise<CommandOutcome> {
  try {
    const res = await sbx.commands.run(cmd, {
      cwd: opts.cwd,
      envs: opts.envs,
      timeoutMs: opts.timeoutMs ?? 120_000,
    });
    return { exitCode: res.exitCode, stdout: res.stdout || "", stderr: res.stderr || "" };
  } catch (err: unknown) {
    if (err instanceof CommandExitError) {
      return { exitCode: err.exitCode, stdout: err.stdout || "", stderr: err.stderr || "" };
    }
    throw err;
  }
}

async function writeCandidates(
  sbx: Sandbox,
  root: string,
  files: SandboxCandidateFile[],
): Promise<void> {
  for (const file of files) {
    await sbx.files.write(`${root}/${file.path}`, file.content);
  }
  await sbx.files.write(
    MANIFEST_PATH,
    JSON.stringify({ root, files: files.map((f) => f.path) }),
  );
}

async function installCheckScripts(sbx: Sandbox): Promise<void> {
  await sbx.files.write(NODE_CHECK_PATH, NODE_CHECK_SCRIPT);
  await sbx.files.write(PYTHON_CHECK_PATH, PYTHON_CHECK_SCRIPT);
}

/** Runs every detected ecosystem check in order and stops at the first failure. */
async function runEcosystemChecks(
  sbx: Sandbox,
  root: string,
  files: SandboxCandidateFile[],
  logs: string[],
  logPrefix: string,
): Promise<CommandOutcome> {
  const ecosystems = detectEcosystems(files);
  if (ecosystems.length === 0) {
    logs.push(`${logPrefix} No Node, Python, Rust, or Go candidates to verify.`);
    return { exitCode: 0, stdout: "No verifiable source or manifest candidates.", stderr: "" };
  }
  const stdoutParts: string[] = [];
  for (const ecosystem of ecosystems) {
    logs.push(`${logPrefix} Running ${ecosystem} verification...`);
    const outcome = await runSandboxCommand(sbx, getEcosystemCommand(ecosystem, files), {
      cwd: root,
    });
    if (outcome.stdout.trim()) stdoutParts.push(outcome.stdout.trim());
    if (outcome.exitCode !== 0) {
      return { exitCode: outcome.exitCode, stdout: stdoutParts.join("\n"), stderr: outcome.stderr };
    }
  }
  return { exitCode: 0, stdout: stdoutParts.join("\n"), stderr: "" };
}

/**
 * In-memory TypeScript compiler API syntax check used when E2B is not configured
 * or the user disabled isolated containers. Syntax-only: it does not resolve types,
 * imports, or run Python/Rust/Go toolchains.
 */
export function runStaticAstCheck(files: SandboxCandidateFile[]): IsolatedCheckResult {
  const logs: string[] = [];
  const errors: string[] = [];
  let checked = 0;
  const unchecked: string[] = [];

  for (const file of files) {
    const lower = file.path.toLowerCase();
    if (lower.endsWith(".json")) {
      checked++;
      try {
        JSON.parse(file.content);
      } catch {
        errors.push(`${file.path}: invalid JSON`);
      }
      continue;
    }
    if (!NODE_SOURCE_EXT.test(lower)) {
      unchecked.push(file.path);
      continue;
    }
    checked++;
    const kind = lower.endsWith(".tsx")
      ? ts.ScriptKind.TSX
      : lower.endsWith(".jsx")
        ? ts.ScriptKind.JSX
        : /\.(js|mjs|cjs)$/.test(lower)
          ? ts.ScriptKind.JS
          : ts.ScriptKind.TS;
    const sourceFile = ts.createSourceFile(file.path, file.content, ts.ScriptTarget.Latest, true, kind);
    const diags =
      (sourceFile as unknown as { parseDiagnostics?: ts.DiagnosticWithLocation[] }).parseDiagnostics || [];
    for (const d of diags) {
      const pos = sourceFile.getLineAndCharacterOfPosition(d.start ?? 0);
      errors.push(
        `${file.path}(${pos.line + 1},${pos.character + 1}): ${ts.flattenDiagnosticMessageText(d.messageText, " ")}`,
      );
    }
  }

  logs.push(
    `[StaticAST] Parsed ${checked} file(s) with the TypeScript compiler API (syntax-only; weaker than E2B verification).`,
  );
  if (unchecked.length > 0) {
    logs.push(
      `[StaticAST] ${unchecked.length} non-JavaScript/TypeScript file(s) were not verified in static mode: ${unchecked.slice(0, 5).join(", ")}`,
    );
  }

  const passed = errors.length === 0;
  return {
    ok: passed,
    exitCode: passed ? 0 : 1,
    stdout: passed ? `Static AST syntax check passed (${checked} file(s), 0 syntax errors).` : "",
    stderr: errors.slice(0, 50).join("\n"),
    passed,
    logs,
  };
}

function extractFailedFiles(errorText: string, files: SandboxCandidateFile[]): string[] {
  const matches = errorText.match(/[\w./\\@()[\]-]+\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs|json|py|rs|go|toml)/g) || [];
  const found = new Set<string>();
  for (const raw of matches) {
    const p = raw.replace(/\\/g, "/").replace(/^\/?(?:home\/user\/(?:repo|workspace)\/)?/, "").toLowerCase();
    const hit = files.find((f) => f.path.toLowerCase().endsWith(p));
    if (hit) found.add(hit.path);
  }
  return found.size > 0 ? Array.from(found) : files.map((f) => f.path);
}

/**
 * Universal Isolated Sandbox Runner.
 * Writes candidates into a fresh E2B micro-VM, runs the fixed ecosystem checks,
 * and always tears the VM down in `finally`. Falls back to the static AST check
 * when `E2B_API_KEY` is not configured.
 */
export async function runIsolatedSandboxCheck(opts: {
  files: SandboxCandidateFile[];
  timeoutMs?: number;
}): Promise<IsolatedCheckResult> {
  const start = Date.now();
  const logs: string[] = [];
  const { files, invalid } = validateCandidates(opts.files);

  if (invalid.length > 0 || files.length === 0 || files.length > MAX_CANDIDATE_FILES) {
    const reason =
      invalid.length > 0
        ? `Rejected unsafe candidate path(s): ${invalid.slice(0, 5).join(", ")}`
        : files.length === 0
          ? "No candidate files supplied."
          : `Too many candidate files (${files.length}; limit ${MAX_CANDIDATE_FILES}).`;
    logs.push(`[SandboxRunner] ${reason}`);
    return { ok: false, exitCode: 2, stdout: "", stderr: reason, passed: false, logs };
  }

  const apiKey = process.env.E2B_API_KEY;
  if (!apiKey) {
    logs.push("[SandboxRunner] E2B_API_KEY not configured; running the static in-memory AST check.");
    const result = runStaticAstCheck(files);
    return { ...result, logs: [...logs, ...result.logs] };
  }

  let sbx: Sandbox | null = null;
  try {
    logs.push("[SandboxRunner] Spawning isolated E2B micro-VM...");
    sbx = await Sandbox.create({ apiKey, timeoutMs: opts.timeoutMs ?? 120_000 });
    logs.push(`[SandboxRunner] Micro-VM active. Writing ${files.length} candidate file(s)...`);
    await installCheckScripts(sbx);
    await writeCandidates(sbx, SCRATCH_ROOT, files);

    const outcome = await runEcosystemChecks(sbx, SCRATCH_ROOT, files, logs, "[SandboxRunner]");
    const passed = outcome.exitCode === 0;
    const stderr = redact(outcome.stderr, []);
    logs.push(
      passed
        ? `[SandboxRunner] Verification passed with exit code 0 (${((Date.now() - start) / 1000).toFixed(2)}s).`
        : `[SandboxRunner] Verification failed with exit code ${outcome.exitCode}: ${stderr.slice(0, 300)}`,
    );
    return {
      ok: true,
      exitCode: outcome.exitCode,
      stdout: redact(outcome.stdout, []),
      stderr,
      passed,
      logs,
    };
  } catch (err: unknown) {
    const errorMsg = redact(err instanceof Error ? err.message : String(err), [apiKey]);
    logs.push(`[SandboxRunner] E2B execution error: ${errorMsg}`);
    return { ok: false, exitCode: 1, stdout: "", stderr: errorMsg, passed: false, logs };
  } finally {
    if (sbx) {
      try {
        await sbx.kill();
        logs.push("[SandboxRunner] Micro-VM destroyed.");
      } catch {
        // Teardown failures are non-fatal; the VM also expires at its timeout.
      }
    }
  }
}

/**
 * Universal Pre-Push Self-Healing Gate.
 * Uses one E2B micro-VM session for up to `maxAttempts` verification attempts with
 * up to five AI repair steps between attempts. A failed gate must block any GitHub write.
 */
export async function verifyAndSelfHealWithE2B(opts: {
  files: SandboxCandidateFile[];
  repoFullName?: string;
  defaultBranch?: string;
  githubAccessToken?: string | null;
  maxAttempts?: number;
}): Promise<E2BVerificationResult> {
  const start = Date.now();
  const maxAttempts = Math.min(Math.max(opts.maxAttempts ?? 3, 1), 3);
  const logs: string[] = [];
  const secrets = [opts.githubAccessToken, process.env.E2B_API_KEY];
  const { files: validFiles, invalid, originalPaths } = validateCandidates(opts.files);

  if (invalid.length > 0 || validFiles.length === 0 || validFiles.length > MAX_CANDIDATE_FILES) {
    const reason =
      invalid.length > 0
        ? `Rejected unsafe candidate path(s): ${invalid.slice(0, 5).join(", ")}`
        : validFiles.length === 0
          ? "No candidate files supplied."
          : `Too many candidate files (${validFiles.length}; limit ${MAX_CANDIDATE_FILES}).`;
    logs.push(`[E2BGate] ${reason}`);
    return {
      ok: false,
      attempts: 0,
      passed: false,
      verifiedFiles: opts.files,
      logs,
      error: reason,
      exitCode: 2,
      stderr: reason,
      stdout: "",
      failedFiles: invalid,
      durationMs: Date.now() - start,
    };
  }

  const apiKey = process.env.E2B_API_KEY;
  if (!apiKey) {
    logs.push("[E2BGate] E2B_API_KEY not configured; running the static AST check (syntax-only fallback).");
    const result = runStaticAstCheck(validFiles);
    logs.push(...result.logs);
    if (!result.passed) {
      return {
        ok: false,
        attempts: 1,
        passed: false,
        verifiedFiles: restorePaths(validFiles, originalPaths),
        logs,
        error: `Static AST verification failed: ${result.stderr.split("\n").slice(0, 3).join("; ")}`,
        exitCode: 1,
        stderr: result.stderr,
        stdout: "",
        failedFiles: extractFailedFiles(result.stderr, validFiles),
        durationMs: Date.now() - start,
      };
    }
    return {
      ok: true,
      attempts: 1,
      passed: true,
      verifiedFiles: restorePaths(validFiles, originalPaths),
      logs,
      badge: "Static AST Syntax Check (E2B not configured)",
      exitCode: 0,
      stdout: result.stdout,
      durationMs: Date.now() - start,
    };
  }

  let sbx: Sandbox | null = null;
  let currentFiles = [...validFiles];
  let lastError = "";
  let lastExitCode = 1;

  try {
    logs.push(`[E2BGate] Initializing pre-push verification micro-VM (max ${maxAttempts} attempt(s))...`);
    sbx = await Sandbox.create({ apiKey, timeoutMs: 180_000 });
    await installCheckScripts(sbx);

    let root = SCRATCH_ROOT;
    const repoName = opts.repoFullName ?? "";
    const branch = opts.defaultBranch ?? "";
    const repoValid = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoName);
    const branchValid = branch === "" || (/^[A-Za-z0-9._/-]+$/.test(branch) && !branch.includes(".."));

    if (opts.githubAccessToken && repoValid && branchValid) {
      // The token travels only through this command's environment. It never appears in
      // the command string, logs, or the cloned repository's .git/config.
      const branchArg = branch ? `--branch ${branch} ` : "";
      const cloneCmd =
        `git -c credential.helper= -c 'credential.helper=!f() { echo username=x-access-token; echo "password=$GRAFT_GIT_TOKEN"; }; f' ` +
        `clone --depth 1 ${branchArg}https://github.com/${repoName}.git ${REPO_ROOT}`;
      const clone = await runSandboxCommand(sbx, cloneCmd, {
        envs: { GRAFT_GIT_TOKEN: opts.githubAccessToken, GIT_TERMINAL_PROMPT: "0" },
        timeoutMs: 90_000,
      });
      if (clone.exitCode === 0) {
        root = REPO_ROOT;
        logs.push(`[E2BGate] Cloned \`${repoName}\` into ${REPO_ROOT} for repository-context checks.`);
      } else {
        logs.push(
          `[E2BGate] Repository clone unavailable (exit ${clone.exitCode}); verifying candidates in an isolated scratch workspace.`,
        );
      }
    } else if (opts.repoFullName && !repoValid) {
      logs.push("[E2BGate] Repository name failed validation; skipping repository clone.");
    }

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await writeCandidates(sbx, root, currentFiles);
      logs.push(`[E2BGate] Attempt ${attempt}/${maxAttempts}: verifying ${currentFiles.length} file(s)...`);

      const outcome = await runEcosystemChecks(sbx, root, currentFiles, logs, `[E2BGate] Attempt ${attempt}:`);
      if (outcome.exitCode === 0) {
        logs.push(`[E2BGate] Attempt ${attempt}: verification passed with exit code 0.`);
        return {
          ok: true,
          attempts: attempt,
          passed: true,
          verifiedFiles: restorePaths(currentFiles, originalPaths),
          logs,
          badge:
            attempt === 1
              ? `E2B Sandbox Verified (Passed on Attempt 1/${maxAttempts})`
              : `E2B Sandbox Verified (Self-Healed on Attempt ${attempt}/${maxAttempts})`,
          exitCode: 0,
          stdout: redact(outcome.stdout, secrets),
          durationMs: Date.now() - start,
        };
      }

      lastExitCode = outcome.exitCode;
      lastError = redact(
        (outcome.stderr || outcome.stdout || `Process exited with code ${outcome.exitCode}`).trim(),
        secrets,
      );
      logs.push(`[E2BGate] Attempt ${attempt} failed (exit ${outcome.exitCode}): ${lastError.slice(0, 240)}`);

      if (INFRA_EXIT_CODES.has(outcome.exitCode)) {
        logs.push("[E2BGate] The sandbox could not run this check; AI repair cannot resolve an environment failure.");
        return {
          ok: false,
          attempts: attempt,
          passed: false,
          verifiedFiles: restorePaths(currentFiles, originalPaths),
          logs,
          error: `Sandbox verification could not run: ${lastError.slice(0, 300)}`,
          exitCode: outcome.exitCode,
          stderr: lastError,
          stdout: redact(outcome.stdout, secrets),
          failedFiles: currentFiles.map((f) => f.path),
          durationMs: Date.now() - start,
        };
      }

      if (attempt < maxAttempts) {
        logs.push(`[E2BGate] Invoking AI repair agent before attempt ${attempt + 1}...`);
        const model = getVertexModel();
        for (let fixStep = 1; fixStep <= 5; fixStep++) {
          try {
            logs.push(`[E2BGate] AI repair step ${fixStep}/5: synthesizing fixes from compiler output...`);
            const repairPrompt = `You are the Graft Autonomous E2B Code Repair Agent (Step ${fixStep}/5).
The following compiler or syntax errors occurred in the isolated sandbox after applying migration/security updates:

ERROR LOG:
${lastError.slice(0, 2500)}

FILES WITH POTENTIAL ERRORS:
${currentFiles.map((f) => `--- FILE: ${f.path} ---\n${f.content.slice(0, 3000)}`).join("\n\n")}

Fix ONLY the syntax errors, broken imports, or type mismatches causing the above compiler errors.
Return JSON with the updated files:
{
  "repairedFiles": [
    {
      "path": "exact/file/path",
      "content": "complete updated file content without markdown code block backticks"
    }
  ]
}`;

            const repairRes = await withAiRetry(
              () => generateText({ model, prompt: repairPrompt, temperature: 0.1 }),
              { label: "E2B Autonomous Code Repair" },
            );

            const jsonMatch = repairRes.text.trim().match(/\{[\s\S]*\}/);
            if (!jsonMatch) continue;
            const parsed = JSON.parse(jsonMatch[0]) as {
              repairedFiles?: Array<{ path: string; content: string }>;
            };
            if (!Array.isArray(parsed.repairedFiles) || parsed.repairedFiles.length === 0) continue;

            // Only accept repairs for paths that are already candidates; never introduce new files.
            const repairMap = new Map<string, string>();
            for (const rf of parsed.repairedFiles) {
              const normalized = typeof rf.path === "string" ? normalizeCandidatePath(rf.path) : null;
              if (normalized && typeof rf.content === "string") {
                repairMap.set(normalized.toLowerCase(), rf.content);
              }
            }
            let modifiedAny = false;
            currentFiles = currentFiles.map((orig) => {
              const repaired = repairMap.get(orig.path.toLowerCase());
              if (repaired !== undefined) {
                modifiedAny = true;
                logs.push(`[E2BGate] Step ${fixStep}: repaired \`${orig.path}\`.`);
                return { path: orig.path, content: repaired };
              }
              return orig;
            });
            if (modifiedAny) break;
          } catch (repairErr: unknown) {
            logs.push(
              `[E2BGate] Repair step ${fixStep} notice: ${redact(
                repairErr instanceof Error ? repairErr.message : String(repairErr),
                secrets,
              ).slice(0, 200)}`,
            );
          }
        }
      }
    }

    logs.push(`[E2BGate] Bounded retry limit reached (${maxAttempts} attempt(s)). Returning diagnostics.`);
    return {
      ok: false,
      attempts: maxAttempts,
      passed: false,
      verifiedFiles: restorePaths(currentFiles, originalPaths),
      logs,
      error: `E2B Sandbox verification failed after ${maxAttempts} attempt(s): ${lastError.slice(0, 300)}`,
      exitCode: lastExitCode,
      stderr: lastError,
      stdout: "",
      failedFiles: extractFailedFiles(lastError, currentFiles),
      durationMs: Date.now() - start,
    };
  } catch (err: unknown) {
    const errorMsg = redact(err instanceof Error ? err.message : String(err), secrets);
    logs.push(`[E2BGate] Sandbox initialization or execution error: ${errorMsg}`);
    return {
      ok: false,
      attempts: 1,
      passed: false,
      verifiedFiles: restorePaths(currentFiles, originalPaths),
      logs,
      error: `E2B Sandbox verification error: ${errorMsg.slice(0, 300)}`,
      exitCode: 1,
      stderr: errorMsg,
      stdout: "",
      failedFiles: currentFiles.map((f) => f.path),
      durationMs: Date.now() - start,
    };
  } finally {
    if (sbx) {
      try {
        await sbx.kill();
        logs.push("[E2BGate] Sandbox destroyed.");
      } catch {
        // Teardown failures are non-fatal; the VM also expires at its timeout.
      }
    }
  }
}
