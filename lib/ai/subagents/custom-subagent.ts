import { streamTextWithRetry } from "../autonomous-runner";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";
import { buildGroundedRulesBlock } from "./grounding";

export interface CustomSubAgentParams {
  tabId?: string;
  tabTitle?: string;
  repoName: string;
  topic: string;
  query: string;
  groundedContext?: string;
  onChunk?: (delta: string) => void;
}

export async function runCustomArchaeologistSubAgent(
  params: CustomSubAgentParams,
): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are a Custom Specialized Codebase Archaeologist Sub-Agent in Graft Modernization Engine.
Repository: "${params.repoName}".
Specialized Research Topic: "${params.topic}".
Inquiry: "${params.query}".
${buildGroundedRulesBlock(params.groundedContext)}

TASK:
Provide a strictly verified, evidence-backed codebase audit dossier using ONLY the real repository metadata, graph edges, and retrieved source files above.
- State the exact real dependencies/SDKs found in the codebase.
- Cite real file paths and line numbers for every observation and bug/risk found.
- Include real language-tagged code excerpts or \`\`\`diff fixes derived from the actual source lines, and use GFM Markdown tables (never ASCII box tables).
- Clearly distinguish verified facts from anything not yet retrieved.`;

  const fullText = await streamTextWithRetry(
    {
      model,
      prompt,
      temperature: 0.3,
      onChunk: params.onChunk,
    },
    { label: "Custom Archaeologist SubAgent" }
  );

  return {
    id: params.tabId || `tab-custom-${Date.now()}`,
    title: params.tabTitle || params.topic.slice(0, 24),
    type: "custom",
    icon: "compass",
    summary: `Custom codebase investigation complete for "${params.topic}".`,
    markdown: fullText,
    status: "completed",
  };
}
