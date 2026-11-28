/**
 * TEMPORARY diagnostic for Agent Studio stream failures.
 *
 * When `AI_STREAM_DEBUG_ERRORS=true`, the Studio stream route sends a redacted error
 * report to the Retry card and the server log. Without the variable nothing is sent and
 * the fixed user-facing message stays the only output. Remove the variable (and this
 * module) once the failure is diagnosed.
 */

const MAX_REPORT_CHARS = 3000;
const MAX_TRACE_ENTRIES = 20;

export function isStreamDebugEnabled(): boolean {
  return process.env.AI_STREAM_DEBUG_ERRORS === "true";
}

/** Removes credentials and connection details that provider errors can contain. */
export function redactDebugText(text: string): string {
  return text
    .replace(/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "<private-key>")
    .replace(/"private_key"\s*:\s*"[^"]*"/g, '"private_key":"<redacted>"')
    .replace(/\b(postgres(?:ql)?|mysql|mongodb(?:\+srv)?|redis|rediss):\/\/[^\s"'`]+/gi, "<connection-string>")
    .replace(/Bearer\s+[A-Za-z0-9._~+/-]+=*/gi, "Bearer <redacted>")
    .replace(/\bgh[pousr]_[A-Za-z0-9]{20,}/g, "<github-token>")
    .replace(/\bgithub_pat_[A-Za-z0-9_]{20,}/g, "<github-token>")
    .replace(/\bya29\.[0-9A-Za-z._-]+/g, "<google-token>")
    .replace(/\bAIza[0-9A-Za-z_-]{30,}/g, "<google-api-key>")
    .replace(/\be2b_[0-9A-Za-z]{16,}/g, "<e2b-key>")
    .replace(/(https?:\/\/[^\s"'`?]+)\?[^\s"'`]*/g, "$1?<query>");
}

function capText(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max)}\n... [truncated, ${text.length} chars total]` : text;
}

function readField(source: object, key: string): unknown {
  return key in source ? (source as Record<string, unknown>)[key] : undefined;
}

function stringifyValue(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/**
 * Describes an error with the fields AI SDK provider errors carry (`statusCode`,
 * `responseBody`, `url`, `lastError`, `cause`). The result is redacted and capped.
 */
export function describeErrorForDebug(err: unknown, depth = 0): string {
  if (err === null || err === undefined) return String(err);
  if (typeof err !== "object") return redactDebugText(capText(String(err), 1200));

  const lines: string[] = [];
  const name = err instanceof Error ? err.name : "NonErrorObject";
  const message = err instanceof Error ? err.message : stringifyValue(err);
  lines.push(`${name}: ${message}`);

  const statusCode = readField(err, "statusCode");
  if (typeof statusCode === "number") lines.push(`statusCode: ${statusCode}`);
  const code = readField(err, "code");
  if (typeof code === "string" || typeof code === "number") lines.push(`code: ${code}`);
  const url = readField(err, "url");
  if (typeof url === "string") lines.push(`url: ${url}`);
  const isRetryable = readField(err, "isRetryable");
  if (typeof isRetryable === "boolean") lines.push(`isRetryable: ${isRetryable}`);
  const reason = readField(err, "reason");
  if (typeof reason === "string") lines.push(`reason: ${reason}`);
  const responseBody = readField(err, "responseBody");
  if (responseBody !== undefined) lines.push(`responseBody: ${capText(stringifyValue(responseBody), 1200)}`);

  if (depth < 2) {
    const lastError = readField(err, "lastError");
    if (lastError !== undefined) lines.push(`lastError -> ${describeErrorForDebug(lastError, depth + 1)}`);
    const cause = err instanceof Error ? err.cause : readField(err, "cause");
    if (cause !== undefined) lines.push(`cause -> ${describeErrorForDebug(cause, depth + 1)}`);
  }

  return redactDebugText(capText(lines.join("\n"), 2000));
}

/** Collects what happened during a runner turn so a failure can be explained. */
export class StreamDebugTrace {
  private readonly entries: string[] = [];

  /** Keeps the most recent entries: the failure is usually at the end of the turn. */
  add(entry: string): void {
    this.entries.push(redactDebugText(capText(entry, 1500)));
    if (this.entries.length > MAX_TRACE_ENTRIES) this.entries.shift();
  }

  list(): string[] {
    return [...this.entries];
  }
}

/** Builds the report sent to the Retry card and the server log. */
export function buildStreamDebugReport(err: unknown, trace: string[] = []): string {
  const sections = [`Failure: ${describeErrorForDebug(err)}`];
  if (trace.length > 0) {
    sections.push(`Turn trace:\n${trace.map((line, i) => `${i + 1}. ${line}`).join("\n")}`);
  }
  return redactDebugText(capText(sections.join("\n\n"), MAX_REPORT_CHARS));
}
