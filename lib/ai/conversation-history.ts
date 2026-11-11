export interface RawLlmMessage {
  role: "user" | "assistant";
  content: string;
}

/**
 * Formats the latest raw conversation turns (default 15, no summarization/compaction)
 * for direct multi-turn continuity in Vertex streamText().
 */
export function buildRawConversationMessages(
  rowsDescending: Array<{ role: string; content: string | null }>,
  appendFinalUserPrompt?: string
): RawLlmMessage[] {
  const chronological = [...rowsDescending].reverse();
  const formatted: RawLlmMessage[] = [];

  for (const row of chronological) {
    const content = (row.content ?? "").trim();
    if (!content) continue;
    const role: "user" | "assistant" = row.role === "assistant" ? "assistant" : "user";

    // Merge consecutive messages of identical role only if adjacent after skipping empty assistant placeholders
    const prev = formatted[formatted.length - 1];
    if (prev && prev.role === role) {
      prev.content = `${prev.content}\n\n${content}`;
    } else {
      formatted.push({ role, content });
    }
  }

  if (appendFinalUserPrompt && appendFinalUserPrompt.trim()) {
    const finalText = appendFinalUserPrompt.trim();
    const prev = formatted[formatted.length - 1];
    if (prev && prev.role === "user") {
      if (prev.content !== finalText) {
        prev.content = `${prev.content}\n\n${finalText}`;
      }
    } else {
      formatted.push({ role: "user", content: finalText });
    }
  }

  // Ensure history doesn't start with an orphan assistant turn if the window cut mid-turn
  while (formatted.length > 1 && formatted[0].role === "assistant") {
    formatted.shift();
  }

  return formatted;
}

