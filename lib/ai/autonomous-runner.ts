import { streamText, isStepCount, type LanguageModel, type ToolSet } from "ai";
import type { RawLlmMessage } from "./conversation-history";
import { describeErrorSafely, logSafeError } from "@/lib/http/safe-error";

export interface AutonomousStreamCallbacks {
  onThoughtDelta?: (delta: string) => void;
  onTextDelta?: (delta: string) => void;
  onContinuationRound?: (round: number) => void;
}

export interface AutonomousStreamOptions {
  maxRounds?: number;
  maxStepsPerRound?: number;
  temperature?: number;
  rolePromptContext?: string;
}

export interface AutonomousStreamResult {
  fullAssistantText: string;
  fullThoughtsText: string;
  totalRounds: number;
  isComplete: boolean;
}

const COMPACT_THRESHOLD_CHARS = 500;
const COMPACT_PREVIEW_CHARS = 300;
const RECENT_MESSAGES_KEPT_INTACT = 6;
/** Short pause before continuing after a failed round, so a rate limit can clear. */
const ERROR_ROUND_BACKOFF_MS = 1000;

/** Thrown only when a turn failed without producing any text or tool activity. Message is fixed. */
export class AutonomousStreamError extends Error {
  constructor() {
    super("The model stream failed.");
    this.name = "AutonomousStreamError";
  }
}

/**
 * Executes an async AI operation with exponential backoff retry for transient
 * provider errors (HTTP 429 rate limits, 503 service unavailable, socket hang-ups).
 */
export async function withAiRetry<T>(
  operation: () => Promise<T>,
  options: { maxRetries?: number; initialDelayMs?: number; label?: string } = {}
): Promise<T> {
  const maxRetries = options.maxRetries ?? 3;
  let delay = options.initialDelayMs ?? 1000;
  let lastError: unknown;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (err: unknown) {
      lastError = err;
      const errMsg = String(err);
      const isRetryable =
        errMsg.includes("429") ||
        errMsg.includes("503") ||
        errMsg.includes("quota") ||
        errMsg.includes("rate limit") ||
        errMsg.includes("ResourceExhausted") ||
        errMsg.includes("socket hang up") ||
        errMsg.includes("fetch failed") ||
        errMsg.includes("ECONNRESET");

      if (!isRetryable || attempt === maxRetries) {
        throw err;
      }

      console.warn(
        `[AiRetry] ${options.label || "AI operation"} attempt ${attempt}/${maxRetries} failed (${describeErrorSafely(err)}). Retrying in ${delay}ms...`
      );
      await new Promise((res) => setTimeout(res, delay));
      delay = Math.min(delay * 2, 8000);
    }
  }

  throw lastError;
}

/**
 * Executes a streaming text generation with exponential backoff retry for transient
 * provider errors, streaming each text chunk to the consumer callback.
 */
export async function streamTextWithRetry(
  params: {
    model: LanguageModel;
    prompt: string;
    temperature?: number;
    onChunk?: (chunk: string) => void;
  },
  options: { maxRetries?: number; label?: string } = {}
): Promise<string> {
  return withAiRetry(
    async () => {
      const result = streamText({
        model: params.model,
        prompt: params.prompt,
        temperature: params.temperature ?? 0.2,
        // The default handler logs the raw provider error.
        onError: ({ error }) => logSafeError(options.label || "AI stream", error, "warn"),
      });

      let fullText = "";
      for await (const chunk of result.textStream) {
        fullText += chunk;
        params.onChunk?.(chunk);
      }
      return fullText;
    },
    { maxRetries: options.maxRetries ?? 3, label: options.label }
  );
}

function compactToolResultPart(part: unknown): unknown {
  if (!part || typeof part !== "object") return part;
  const resultPart = part as { type?: unknown; output?: unknown };
  if (resultPart.type !== "tool-result" || !resultPart.output || typeof resultPart.output !== "object") {
    return part;
  }
  const output = resultPart.output as { type?: unknown; value?: unknown };
  const isError = output.type === "error-text" || output.type === "error-json";
  if (!isError && output.type !== "text" && output.type !== "json") return part;

  const serialized = typeof output.value === "string" ? output.value : JSON.stringify(output.value ?? null);
  if (serialized.length <= COMPACT_THRESHOLD_CHARS) return part;

  // toolCallId and toolName stay, so the result still pairs with its tool call.
  return {
    ...resultPart,
    output: {
      type: isError ? "error-text" : "text",
      value: `${serialized.slice(0, COMPACT_PREVIEW_CHARS)}\n... [Prior tool output compacted to preserve context: ${serialized.length} chars total]`,
    },
  };
}

/**
 * Shortens older tool results so later rounds do not resend every full file read.
 * AI SDK tool messages hold an array of `tool-result` parts. The last six messages stay
 * unchanged. Compacted output is shorter than the threshold, so running this again is a no-op.
 */
export function compactWorkingMessages<T extends { role: string; content: unknown }>(messages: T[]): T[] {
  const cutoff = Math.max(0, messages.length - RECENT_MESSAGES_KEPT_INTACT);
  return messages.map((msg, index) => {
    if (index >= cutoff || msg.role !== "tool") return msg;
    if (Array.isArray(msg.content)) {
      return { ...msg, content: msg.content.map(compactToolResultPart) };
    }
    if (typeof msg.content === "string" && msg.content.length > COMPACT_THRESHOLD_CHARS) {
      return {
        ...msg,
        content: `${msg.content.slice(0, COMPACT_PREVIEW_CHARS)}\n... [Prior tool output compacted to preserve context: ${msg.content.length} chars total]`,
      };
    }
    return msg;
  });
}

function waitUnlessAborted(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal.aborted) return resolve();
    const timer = setTimeout(done, ms);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    }
    signal.addEventListener("abort", done, { once: true });
  });
}

/**
 * Autonomous continuation streaming engine.
 *
 * Each round runs up to `maxStepsPerRound` model/tool steps. When a round ends without a
 * finished answer, the engine runs a continuation round in the SAME assistant bubble over
 * the SAME SSE stream, up to `maxRounds`. The model may call tools in every round.
 */
export async function runAutonomousStreamSession(params: {
  model: LanguageModel;
  system: string;
  initialMessages: RawLlmMessage[];
  tools?: ToolSet;
  abortSignal?: AbortSignal;
  callbacks?: AutonomousStreamCallbacks;
  options?: AutonomousStreamOptions;
}): Promise<AutonomousStreamResult> {
  const { model, system, initialMessages, tools, abortSignal: providedSignal, callbacks, options = {} } = params;

  const abortSignal = providedSignal ?? new AbortController().signal;

  const maxRounds = options.maxRounds ?? 5;
  const maxStepsPerRound = options.maxStepsPerRound ?? 10;
  const temperature = options.temperature ?? 0.2;
  const roleContext = options.rolePromptContext ?? "investigation and modernization";

  // Working state across continuation rounds
  let currentMessages: Array<RawLlmMessage | Record<string, unknown>> = [...initialMessages];
  let fullAssistantText = "";
  let fullThoughtsText = "";
  let round = 0;
  let isComplete = false;
  const seenToolSignatures = new Map<string, number>();

  while (round < maxRounds && !abortSignal.aborted && !isComplete) {
    round++;

    if (round > 1) {
      callbacks?.onContinuationRound?.(round);
    }

    let streamError: unknown = null;
    const roundResult = streamText({
      model,
      system,
      messages: currentMessages as never,
      tools,
      stopWhen: isStepCount(maxStepsPerRound),
      abortSignal,
      temperature,
      onError: ({ error }) => logSafeError("AutonomousRunner", error, "warn"),
    });

    try {
      for await (const part of roundResult.fullStream) {
        if (abortSignal.aborted) break;

        if (part.type === "reasoning-delta") {
          if (part.text) {
            fullThoughtsText += part.text;
            callbacks?.onThoughtDelta?.(part.text);
          }
        } else if (part.type === "text-delta") {
          if (part.text) {
            fullAssistantText += part.text;
            callbacks?.onTextDelta?.(part.text);
          }
        } else if (part.type === "tool-call") {
          // Track repeated tool signatures for loop detection
          const sig = `${part.toolName}:${JSON.stringify(part.input ?? {})}`;
          seenToolSignatures.set(sig, (seenToolSignatures.get(sig) ?? 0) + 1);
        } else if (part.type === "error") {
          streamError = part.error;
        }
      }
    } catch (partErr) {
      streamError = partErr;
    }

    if (abortSignal.aborted) break;

    // Steps that finished before an error still resolve; with no finished step these reject.
    const responseMessages = await Promise.resolve(roundResult.responseMessages).catch(() => []);
    const finishReason = await Promise.resolve(roundResult.finishReason).catch(() => "unknown");

    const hasEmittedText = fullAssistantText.trim().length > 0;
    const hasToolActivity = seenToolSignatures.size > 0 || responseMessages.length > 0;

    if (streamError !== null) {
      // The answer was being written: keep it rather than re-prompting into a duplicate.
      if (hasEmittedText) break;
      // Nothing produced at all: there is nothing to continue from.
      if (!hasToolActivity) throw new AutonomousStreamError();
      // Tools already ran: continue from their results in the next round.
    } else if (finishReason === "stop" && hasEmittedText) {
      // Finished writing and not paused on pending tool calls: complete.
      isComplete = true;
      break;
    }

    if (round >= maxRounds) break;

    // Continuation needed: append assistant tool calls + tool results to working context
    for (const msg of responseMessages) {
      currentMessages.push(msg as Record<string, unknown>);
    }

    let hasRepeatedLoop = false;
    for (const count of seenToolSignatures.values()) {
      if (count >= 3) {
        hasRepeatedLoop = true;
        break;
      }
    }

    currentMessages = compactWorkingMessages(currentMessages as Array<{ role: string; content: unknown }>);

    const continuationInstruction = hasRepeatedLoop
      ? `Continue your ${roleContext} from where you left off based on the tool results above. Notice: You have already inspected some target files repeatedly. Proceed with synthesizing your findings or inspect other unexamined modules. If you have gathered sufficient information, synthesize your complete, grounded response now.`
      : `Continue your ${roleContext} from where you left off based on the tool results above. If you need to inspect more files or trace dependencies, continue using tools. If you have gathered sufficient information, synthesize your complete, grounded response now.`;

    currentMessages.push({
      role: "user",
      content: continuationInstruction,
    });

    if (streamError !== null) {
      await waitUnlessAborted(ERROR_ROUND_BACKOFF_MS, abortSignal);
    }
  }

  return {
    fullAssistantText,
    fullThoughtsText,
    totalRounds: round,
    isComplete,
  };
}
