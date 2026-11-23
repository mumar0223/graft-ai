/**
 * Error hygiene for API boundaries. Raw error messages can contain database
 * hostnames (Prisma P1001: "Can't reach database server at ..."), table and column
 * names, provider response bodies, or file paths, so they never go to clients,
 * logs, notifications, or stored records. Log only the error class and code.
 */
export function describeErrorSafely(err: unknown): string {
  const name = err instanceof Error ? err.name : "UnknownError";
  const code =
    err && typeof err === "object" && "code" in err && typeof (err as { code: unknown }).code === "string"
      ? (err as { code: string }).code
      : "";
  return code ? `${name} (${code})` : name;
}

export function logSafeError(context: string, err: unknown, level: "error" | "warn" = "error"): void {
  const line = `[${context}] ${describeErrorSafely(err)}`;
  if (level === "warn") console.warn(line);
  else console.error(line);
}
