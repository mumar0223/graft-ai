import { streamText } from "ai";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";

export interface CustomSubAgentParams {
  repoName: string;
  topic: string;
  query: string;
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

TASK:
Provide an in-depth codebase audit dossier.
Include architectural observations, exact file path references, code examples, and actionable modernization recommendations in GitHub Flavored Markdown.`;

  const result = streamText({
    model,
    prompt,
    temperature: 0.3,
  });

  let fullText = "";
  for await (const chunk of result.textStream) {
    fullText += chunk;
    params.onChunk?.(chunk);
  }

  return {
    id: `tab-custom-${Date.now()}`,
    title: params.topic.slice(0, 24),
    type: "custom",
    icon: "compass",
    summary: `Custom codebase investigation complete for "${params.topic}".`,
    markdown: fullText,
    status: "completed",
  };
}
