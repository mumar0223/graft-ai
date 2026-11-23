import type { SubAgentResultTab, ToolCallItem } from "./types";
import type { PrConfirmationCard } from "./pr-confirmation-types";

export interface TabDeltaEmitter {
  onToolDelta?: (delta: {
    toolCall: ToolCallItem;
    subAgentTab?: SubAgentResultTab;
    /** In-chat card to persist on the assistant message (e.g. PR approval). */
    interactiveUi?: PrConfirmationCard;
  }) => void;
}

/**
 * Normalizes, de-duplicates, and filters inspected repository file paths.
 */
export function normalizeInspectedFiles(paths: Array<string | undefined | null>): string[] {
  const unique = new Set<string>();
  for (const item of paths) {
    if (!item || typeof item !== "string") continue;
    const cleaned = item.trim().replace(/\\/g, "/").replace(/^\.?\//, "");
    if (cleaned) unique.add(cleaned);
  }
  return Array.from(unique).slice(0, 40);
}

/**
 * Matches a node/tree file path against AI-inspected paths without false substring collisions.
 */
export function isFilePathMatch(nodePath: string, inspectedFiles: string[]): boolean {
  if (!nodePath || !inspectedFiles || inspectedFiles.length === 0) return false;
  const normNode = nodePath.trim().replace(/\\/g, "/").replace(/^\.?\//, "").toLowerCase();
  if (!normNode) return false;

  return inspectedFiles.some((raw) => {
    const target = (raw || "").trim().replace(/\\/g, "/").replace(/^\.?\//, "").toLowerCase();
    if (!target) return false;
    return (
      normNode === target ||
      normNode.endsWith(`/${target}`) ||
      target.endsWith(`/${normNode}`)
    );
  });
}

/**
 * Creates a throttled live streamer for SwarmTabs + ToolCall updates so both
 * Agent Studio and Sidebar Archaeologist mount and stream sub-agent tabs identically.
 */
export function createTabStreamer(
  emitter: TabDeltaEmitter,
  initialTab: SubAgentResultTab,
  initialToolCall: ToolCallItem
) {
  let lastEmitTime = 0;
  let accumulatedMarkdown = "";
  let trackedFiles = normalizeInspectedFiles([
    ...(initialToolCall.files ?? []),
  ]);

  const buildToolCall = (overrides: Partial<ToolCallItem> = {}): ToolCallItem => ({
    ...initialToolCall,
    ...overrides,
    files: trackedFiles.length > 0 ? trackedFiles : overrides.files,
  });

  // Mount the tab immediately when invoked
  emitter.onToolDelta?.({
    toolCall: buildToolCall({ status: "calling" }),
    subAgentTab: { ...initialTab, markdown: "", status: "calling" },
  });

  return {
    setFiles: (files: string[]) => {
      trackedFiles = normalizeInspectedFiles([...trackedFiles, ...files]);
      emitter.onToolDelta?.({
        toolCall: buildToolCall({ status: "calling" }),
        subAgentTab: {
          ...initialTab,
          markdown: accumulatedMarkdown,
          status: "calling",
        },
      });
    },

    onChunk: (chunk: string) => {
      accumulatedMarkdown += chunk;
      const now = Date.now();
      if (now - lastEmitTime >= 60) {
        lastEmitTime = now;
        emitter.onToolDelta?.({
          toolCall: buildToolCall({ status: "calling" }),
          subAgentTab: {
            ...initialTab,
            markdown: accumulatedMarkdown,
            status: "calling",
          },
        });
      }
    },

    finalize: (finalTab: SubAgentResultTab, extraFiles?: string[]) => {
      if (extraFiles && extraFiles.length > 0) {
        trackedFiles = normalizeInspectedFiles([...trackedFiles, ...extraFiles]);
      }
      const completedTab: SubAgentResultTab = {
        ...initialTab,
        ...finalTab,
        id: initialTab.id,
        title: finalTab.title || initialTab.title,
        markdown: finalTab.markdown || accumulatedMarkdown,
        status: "completed",
      };
      emitter.onToolDelta?.({
        toolCall: buildToolCall({
          status: "completed",
          summary: finalTab.summary || initialToolCall.summary,
          result: completedTab,
        }),
        subAgentTab: completedTab,
      });
    },

    fail: (safeMessage: string) => {
      emitter.onToolDelta?.({
        toolCall: buildToolCall({
          status: "error",
          summary: safeMessage,
        }),
        subAgentTab: {
          ...initialTab,
          markdown: accumulatedMarkdown || `> ${safeMessage}`,
          summary: safeMessage,
          status: "error",
        },
      });
    },
  };
}
