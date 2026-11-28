import type { SubAgentResultTab, ToolCallItem } from "./types";

/**
 * Shared SSE contract for the Agent Studio and Sidebar Archaeologist streams.
 *
 * - `tool_delta` carries one changed tool call and, for sub-agents, its one tab (full markdown).
 *   Clients replace or add the item by `id`.
 * - `tool_update` carries the full tool, tab, and card state. It is sent for card changes
 *   and continuations; `done` carries the final full state.
 */
export interface ToolDeltaEvent {
  toolCall: ToolCallItem;
  tab?: SubAgentResultTab;
}

/** Interval for `: ping` SSE comments that keep quiet connections open. */
export const SSE_KEEPALIVE_MS = 15_000;

/** Tool calls sent over SSE drop `result`: completed sub-agents repeat their whole tab there. */
export function toSseToolCall(toolCall: ToolCallItem): ToolCallItem {
  if (toolCall.result === undefined) return toolCall;
  const rest: ToolCallItem = { ...toolCall };
  delete rest.result;
  return rest;
}

export function toSseToolCalls(toolCalls: Iterable<ToolCallItem>): ToolCallItem[] {
  return Array.from(toolCalls, toSseToolCall);
}

/** Replaces the item with the same `id`, or appends it, without mutating the list. */
export function upsertById<T extends { id: string }>(list: readonly T[], item: T): T[] {
  const index = list.findIndex((entry) => entry.id === item.id);
  if (index < 0) return [...list, item];
  const next = list.slice();
  next[index] = item;
  return next;
}
