import { streamTextWithRetry } from "../autonomous-runner";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";
import { buildGroundedRulesBlock } from "./grounding";

export interface MigrationSynthParams {
  tabId?: string;
  tabTitle?: string;
  repoName: string;
  targetFramework?: string;
  filesToMigrate?: string[];
  groundedContext?: string;
  onChunk?: (delta: string) => void;
}

export async function runMigrationSynthesizerSubAgent(params: MigrationSynthParams): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are the Specialized Migration Synthesizer Sub-Agent in Graft Modernization Engine.
Target Repository: "${params.repoName}".
Target Upgrade / Goal: "${params.targetFramework || "Modernize retrieved files to current stable patterns"}".
Files in Scope: ${params.filesToMigrate?.join(", ") || "Retrieved repository files"}.
${buildGroundedRulesBlock(params.groundedContext)}

TASK:
1. Synthesize concrete code fixes or modernization patches grounded strictly in the retrieved source code and real \`package.json\` versions above.
2. Provide clean unified Git diff blocks \`\`\`diff derived directly from the real file lines shown above.
3. Summarize any real \`package.json\` dependency updates and exact verification steps in a GFM Markdown table.`;

  const fullText = await streamTextWithRetry(
    {
      model,
      prompt,
      temperature: 0.2,
      onChunk: params.onChunk,
    },
    { label: "Migration Synthesizer SubAgent" }
  );

  const repoShort = params.repoName.split("/").pop() || params.repoName;

  return {
    id: params.tabId || `tab-migr-${repoShort}-${Date.now()}`,
    title: params.tabTitle || (repoShort ? `PR: ${repoShort.slice(0, 16)}` : "Migration Studio PR"),
    type: "migration_synth",
    icon: "git-pull-request",
    summary: `Synthesized verified PR migration recipes for ${params.repoName}.`,
    markdown: fullText,
    status: "completed",
  };
}
