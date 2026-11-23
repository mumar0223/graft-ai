import { streamText, isStepCount, type LanguageModel, type ToolSet } from "ai";
import type { RawLlmMessage } from "./conversation-history";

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
        `[AiRetry] ${options.label || "AI operation"} attempt ${attempt}/${maxRetries} failed with retryable error. Retrying in ${delay}ms...`,
        err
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

/**
 * Compacts older tool-call results in working memory to preserve context window
 * while keeping the model grounded on what it investigated.
 */
function compactWorkingMessages<T extends { role: string; content: unknown }>(
  messages: T[]
): T[] {
  if (messages.length <= 16) return messages;

  // Keep initial prompt messages (first 2) and recent context (last 6) intact
  const prefix = messages.slice(0, 2);
  const middle = messages.slice(2, -6);
  const suffix = messages.slice(-6);

  const compactedMiddle = middle.map((msg) => {
    if (msg.role === "tool" && typeof msg.content === "string" && msg.content.length > 500) {
      return {
        ...msg,
        content: `${msg.content.slice(0, 300)}\n... [Prior tool output compacted to preserve context: ${msg.content.length} chars total]`,
      };
    }
    return msg;
  });

  return [...prefix, ...compactedMiddle, ...suffix];
}

/**
 * Autonomous continuation streaming engine inspired by OpenCode/Antigravity/Codex.
 *
 * Rather than abruptly stopping after a rigid step count and leaving blank assistant text,
 * this engine detects when tool executions occurred and automatically executes continuation
 * rounds in the SAME assistant bubble over the SAME ongoing SSE stream.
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
  const {
    model,
    system,
    initialMessages,
    tools,
    abortSignal: providedSignal,
    callbacks,
    options = {},
  } = params;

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
    const isFinalSafetyRound = round >= maxRounds;

    if (round > 1) {
      callbacks?.onContinuationRound?.(round);
    }

    // On the final safety round, if we still have no text, disable tools to guarantee text synthesis
    const activeTools = isFinalSafetyRound && !fullAssistantText.trim() ? undefined : tools;

    let roundResult;
    try {
      roundResult = streamText({
        model,
        system,
        messages: currentMessages as never,
        tools: activeTools,
        stopWhen: isStepCount(maxStepsPerRound),
        abortSignal,
        temperature,
      });
    } catch (streamErr) {
      if (abortSignal.aborted) break;
      console.error(`[AutonomousRunner] Round ${round} initiation error:`, streamErr);
      throw streamErr;
    }

    // Consume this round's full stream deltas
    try {
      for await (const part of roundResult.fullStream) {
        if (abortSignal.aborted) break;
        const chunk = part as { type: string; textDelta?: string; text?: string; toolName?: string; args?: unknown };

        if (chunk.type === "reasoning-delta") {
          const delta = chunk.textDelta || chunk.text || "";
          if (delta) {
            fullThoughtsText += delta;
            callbacks?.onThoughtDelta?.(delta);
          }
        } else if (chunk.type === "text-delta") {
          const delta = chunk.textDelta || chunk.text || "";
          if (delta) {
            fullAssistantText += delta;
            callbacks?.onTextDelta?.(delta);
          }
        } else if (chunk.type === "tool-call" && chunk.toolName) {
          // Track repeated tool signatures for loop detection
          const sig = `${chunk.toolName}:${JSON.stringify(chunk.args ?? {})}`;
          seenToolSignatures.set(sig, (seenToolSignatures.get(sig) ?? 0) + 1);
        }
      }
    } catch (partErr) {
      if (abortSignal.aborted) break;
      console.warn(`[AutonomousRunner] Round ${round} stream chunk error:`, partErr);
    }

    if (abortSignal.aborted) break;

    // Check completion condition and tool activity
    const responseMessages = await Promise.resolve(roundResult.responseMessages).catch(() => []);
    const finishReason = await Promise.resolve(roundResult.finishReason).catch(() => "unknown");

    const hasEmittedText = fullAssistantText.trim().length > 0;
    const hasToolActivity = responseMessages.length > 0;

    // OpenCode principle:
    // If the model finished emitting its text response and is not paused on pending tool calls, it is complete.
    if (finishReason === "stop" && hasEmittedText) {
      isComplete = true;
      break;
    }

    // If we've reached the final safety round, we stop
    if (isFinalSafetyRound) {
      isComplete = true;
      break;
    }

    // Continuation needed!
    // Append generated response messages (assistant tool calls + tool results) to working context
    if (responseMessages.length > 0) {
      for (const msg of responseMessages) {
        currentMessages.push(msg as Record<string, unknown>);
      }
    }

    // Check for repetitive tool loops
    let hasRepeatedLoop = false;
    for (const count of seenToolSignatures.values()) {
      if (count >= 3) {
        hasRepeatedLoop = true;
        break;
      }
    }

    // Context management: compact if context size is growing large
    if (currentMessages.length > 18) {
      currentMessages = compactWorkingMessages(currentMessages as Array<{ role: string; content: unknown }>);
    }

    // Build continuation steering prompt (retry/continuation style, not a rushed conclusion)
    const continuationInstruction = hasRepeatedLoop
      ? `Continue your ${roleContext} from where you left off based on the tool results above. Notice: You have already inspected some target files repeatedly. Proceed with synthesizing your findings or inspect other unexamined modules. If you have gathered sufficient information, synthesize your complete, grounded response now.`
      : `Continue your ${roleContext} from where you left off based on the tool results above. If you need to inspect more files or trace dependencies, continue using tools. If you have gathered sufficient information, synthesize your complete, grounded response now.`;

    currentMessages.push({
      role: "user",
      content: continuationInstruction,
    });
  }

  return {
    fullAssistantText,
    fullThoughtsText,
    totalRounds: round,
    isComplete,
  };
}
