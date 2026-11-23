import type { SubAgentResultTab, ToolCallItem } from "./types";
import type { PrConfirmationCard } from "./pr-confirmation-types";
import { createSharedArchaeologyTools } from "./tools/shared-repo-tools";

export interface OrchestratorContext {
  userId: string;
  repositoryId?: string;
  repoName: string;
  onToolDelta?: (delta: {
    toolCall: ToolCallItem;
    subAgentTab?: SubAgentResultTab;
    interactiveUi?: PrConfirmationCard;
  }) => void;
}

/**
 * Provides Codebase Map Archaeologist tools scoped cleanly to the active repository,
 * combining real GitHub file inspection and parallel sub-agents without Agent Studio
 * pipeline/schedule mutation tools.
 */
export function getOrchestratorTools(ctx: OrchestratorContext) {
  return {
    ...createSharedArchaeologyTools({
      userId: ctx.userId,
      repositoryId: ctx.repositoryId,
      defaultRepoName: ctx.repoName,
      onToolDelta: ctx.onToolDelta,
    }),
  };
}
