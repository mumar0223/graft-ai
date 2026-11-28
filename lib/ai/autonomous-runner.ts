import { streamText, isStepCount, type LanguageModel, type ToolSet } from "ai";
import type { RawLlmMessage } from "./conversation-history";
import { describeErrorSafely, logSafeError } from "@/lib/http/safe-error";
import { describeErrorForDebug, StreamDebugTrace } from "./stream-debug";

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
  /** When the time budget started (defaults to now). Routes pass the request start time. */
  startedAtMs?: number;
  /** Soft deadline: after this, no more tool calls; the model must write its answer. */
  maxDurationMs?: number;
  /** Hard stop: the model stream is aborted and partial text is returned. */
  hardStopMs?: number;
}

export interface AutonomousStreamResult {
  fullAssistantText: string;
  fullThoughtsText: string;
  totalRounds: number;
  isComplete: boolean;
}

/** Leaves headroom inside the 300s route limit for the final answer and persistence. */
export const DEFAULT_SOFT_DEADLINE_MS = 180_000;
export const DEFAULT_HARD_STOP_MS = 270_000;

const COMPACT_THRESHOLD_CHARS = 500;
const COMPACT_PREVIEW_CHARS = 300;
const RECENT_MESSAGES_KEPT_INTACT = 6;

/**
 * Thrown when the model stream fails before any answer text was written. The message is
 * fixed; `trace` holds redacted turn events for the temporary debug report only.
 */
export class AutonomousStreamError extends Error {
  readonly trace: string[];

  constructor(trace: string[] = []) {
    super("The model stream failed.");
    this.name = "AutonomousStreamError";
    this.trace = trace;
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

/**
 * Autonomous continuation streaming engine.
 *
 * When a round ends on tool calls without an answer, the engine runs continuation rounds
 * in the SAME assistant bubble over the SAME SSE stream. The last round, and every step
 * after the soft deadline, runs with `toolChoice: "none"` so the model must write its answer.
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

  const maxRounds = options.maxRounds ?? 5;
  const maxStepsPerRound = options.maxStepsPerRound ?? 10;
  const temperature = options.temperature ?? 0.2;
  const roleContext = options.rolePromptContext ?? "investigation and modernization";

  const startedAtMs = options.startedAtMs ?? Date.now();
  const softDeadline = startedAtMs + (options.maxDurationMs ?? DEFAULT_SOFT_DEADLINE_MS);
  const hardStopDelay = Math.max(0, startedAtMs + (options.hardStopMs ?? DEFAULT_HARD_STOP_MS) - Date.now());
  const pastSoftDeadline = () => Date.now() >= softDeadline;

  const hardStop = new AbortController();
  const hardStopTimer = setTimeout(() => hardStop.abort(), hardStopDelay);
  const abortSignal = providedSignal ? AbortSignal.any([providedSignal, hardStop.signal]) : hardStop.signal;

  // Working state across continuation rounds
  let currentMessages: Array<RawLlmMessage | Record<string, unknown>> = [...initialMessages];
  let fullAssistantText = "";
  let fullThoughtsText = "";
  let round = 0;
  let isComplete = false;
  const seenToolSignatures = new Map<string, number>();
  const trace = new StreamDebugTrace();

  try {
    while (round < maxRounds && !abortSignal.aborted && !isComplete) {
      round++;
      const isFinalRound = round >= maxRounds || pastSoftDeadline();

      if (round > 1) {
        callbacks?.onContinuationRound?.(round);
      }

      let streamError: unknown = null;
      const roundResult = streamText({
        model,
        system,
        messages: currentMessages as never,
        tools,
        // Tools stay declared (the history holds tool calls); "none" stops new calls.
        toolChoice: tools && isFinalRound ? "none" : undefined,
        prepareStep: () => (tools && pastSoftDeadline() ? { toolChoice: "none" as const } : {}),
        stopWhen: isStepCount(maxStepsPerRound),
        abortSignal,
        temperature,
        onError: ({ error }) => logSafeError("AutonomousRunner", error, "warn"),
      });

      let stepInRound = 0;
      const where = () => `round ${round}${isFinalRound ? " (final)" : ""} step ${stepInRound}`;
      try {
        for await (const part of roundResult.fullStream) {
          if (abortSignal.aborted) break;

          if (part.type === "start-step") {
            stepInRound++;
          } else if (part.type === "finish-step") {
            if (part.finishReason !== "tool-calls" && part.finishReason !== "stop") {
              trace.add(`${where()}: step finished with finishReason=${part.finishReason} raw=${part.rawFinishReason ?? "none"}`);
            }
          } else if (part.type === "tool-error") {
            trace.add(`${where()}: tool-error in ${part.toolName} -> ${describeErrorForDebug(part.error)}`);
          } else if (part.type === "reasoning-delta") {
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
            trace.add(`${where()}: error stream part -> ${describeErrorForDebug(part.error)}`);
          }
        }
      } catch (partErr) {
        streamError = partErr;
        trace.add(`${where()}: fullStream threw -> ${describeErrorForDebug(partErr)}`);
      }

      if (abortSignal.aborted) break;

      if (streamError !== null) {
        trace.add(
          `${where()}: round ended on a stream error; answer text so far: ${fullAssistantText.trim().length} chars; tool calls this turn: ${seenToolSignatures.size}`
        );
        // Keep what was already written; with nothing written, let the route show its error card.
        if (fullAssistantText.trim()) break;
        throw new AutonomousStreamError(trace.list());
      }

      const responseMessages = await Promise.resolve(roundResult.responseMessages).catch((err: unknown) => {
        trace.add(`${where()}: responseMessages rejected -> ${describeErrorForDebug(err)}`);
        return [];
      });
      const finishReason = await Promise.resolve(roundResult.finishReason).catch((err: unknown) => {
        trace.add(`${where()}: finishReason rejected -> ${describeErrorForDebug(err)}`);
        return "unknown";
      });
      trace.add(
        `${where()}: round finished, finishReason=${finishReason}, ${responseMessages.length} response messages, answer text ${fullAssistantText.trim().length} chars`
      );

      const hasEmittedText = fullAssistantText.trim().length > 0;

      // Finished writing and not paused on pending tool calls: complete.
      if (finishReason === "stop" && hasEmittedText) {
        isComplete = true;
        break;
      }

      if (isFinalRound) {
        isComplete = true;
        break;
      }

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

      const continuationInstruction = pastSoftDeadline()
        ? `The time budget for this turn is used up and no more tools are available. Using only the tool results above, write your complete, grounded response for this ${roleContext} now.`
        : hasRepeatedLoop
          ? `Continue your ${roleContext} from where you left off based on the tool results above. Notice: You have already inspected some target files repeatedly. Proceed with synthesizing your findings or inspect other unexamined modules. If you have gathered sufficient information, synthesize your complete, grounded response now.`
          : `Continue your ${roleContext} from where you left off based on the tool results above. If you need to inspect more files or trace dependencies, continue using tools. If you have gathered sufficient information, synthesize your complete, grounded response now.`;

      currentMessages.push({
        role: "user",
        content: continuationInstruction,
      });
    }
  } finally {
    clearTimeout(hardStopTimer);
  }

  // Hit the hard stop (not a client abort) before any answer: say so instead of leaving a blank bubble.
  if (hardStop.signal.aborted && !providedSignal?.aborted && !fullAssistantText.trim()) {
    const notice =
      "This turn reached its time limit before the final answer was written. The tool results above are saved. Send a follow-up message to continue from them.";
    fullAssistantText = notice;
    callbacks?.onTextDelta?.(notice);
  }

  return {
    fullAssistantText,
    fullThoughtsText,
    totalRounds: round,
    isComplete,
  };
}
