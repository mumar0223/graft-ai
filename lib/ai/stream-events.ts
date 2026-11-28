import type { SubAgentResultTab, ToolCallItem } from "./types";

/**
 * Shared SSE contract for the Agent Studio and Sidebar Archaeologist streams.
 *
 * - `tool_delta` carries only what changed since the previous event:
 *   - `toolCall`: present only when that tool call changed. Clients replace or add it by `id`.
 *   - `tab`: a whole tab, sent the first time a tab appears, when it finishes or fails, and
 *     whenever its text does not simply continue the text already sent.
 *   - `tabAppend`: the characters a streaming tab added since the last event.
 * - `tool_update` carries the full tool, tab, and card state. It is sent for card changes
 *   and continuations; `done` carries the final full state.
 */
export interface TabAppend {
  id: string;
  text: string;
}

export interface ToolDeltaEvent {
  toolCall?: ToolCallItem;
  tab?: SubAgentResultTab;
  tabAppend?: TabAppend;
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

/**
 * Server side: turns each tool/tab update into the smallest `tool_delta` payload, or `null`
 * when nothing changed. One encoder per stream, because it remembers what that stream sent.
 */
export function createToolDeltaEncoder(): (
  toolCall: ToolCallItem,
  tab?: SubAgentResultTab
) => ToolDeltaEvent | null {
  const sentToolCalls = new Map<string, string>();
  const sentMarkdown = new Map<string, string>();

  return (toolCall, tab) => {
    const event: ToolDeltaEvent = {};

    const sseToolCall = toSseToolCall(toolCall);
    const toolCallJson = JSON.stringify(sseToolCall);
    if (sentToolCalls.get(toolCall.id) !== toolCallJson) {
      sentToolCalls.set(toolCall.id, toolCallJson);
      event.toolCall = sseToolCall;
    }

    if (tab) {
      const markdown = tab.markdown ?? "";
      const previous = sentMarkdown.get(tab.id);
      const isStreaming = tab.status === "calling";
      if (previous === undefined || !isStreaming || !markdown.startsWith(previous)) {
        // New, finished, failed, or rewritten tab: send it whole so the client matches exactly.
        event.tab = tab;
        sentMarkdown.set(tab.id, markdown);
      } else if (markdown.length > previous.length) {
        event.tabAppend = { id: tab.id, text: markdown.slice(previous.length) };
        sentMarkdown.set(tab.id, markdown);
      }
    }

    return event.toolCall || event.tab || event.tabAppend ? event : null;
  };
}

/** Client side: applies one `tool_delta` to the current tool calls and tabs without mutating them. */
export function applyToolDelta(
  toolCalls: readonly ToolCallItem[],
  tabs: readonly SubAgentResultTab[],
  delta: ToolDeltaEvent
): { toolCalls: ToolCallItem[]; tabs: SubAgentResultTab[] } {
  let nextToolCalls = toolCalls.slice();
  let nextTabs = tabs.slice();

  if (delta.toolCall?.id) nextToolCalls = upsertById(nextToolCalls, delta.toolCall);
  if (delta.tab?.id) nextTabs = upsertById(nextTabs, delta.tab);

  const append = delta.tabAppend;
  if (append?.id && typeof append.text === "string") {
    const index = nextTabs.findIndex((tab) => tab.id === append.id);
    // A missing tab is skipped; the full state in `done` corrects it.
    if (index >= 0) {
      const target = nextTabs[index];
      nextTabs[index] = { ...target, markdown: `${target.markdown ?? ""}${append.text}` };
    }
  }

  return { toolCalls: nextToolCalls, tabs: nextTabs };
}
