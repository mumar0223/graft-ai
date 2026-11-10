import { streamText } from "ai";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";

export interface DependencyTraceParams {
  repoName: string;
  entryFile?: string;
  depth?: number;
  onChunk?: (delta: string) => void;
}

export async function runDependencyTracerSubAgent(params: DependencyTraceParams): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are the Specialized Dependency Tracer & Blast Radius Sub-Agent in Graft Modernization Engine.
Target Repository: "${params.repoName}".
Entry Point / Target Module: "${params.entryFile || "App Router Core & Config"}".

TASK:
1. Trace upstream callers and downstream dependencies for this module.
2. Calculate the breaking blast radius if this module is refactored or upgraded.
3. Include an architectural Mermaid flowchart diagram fenced in \`\`\`mermaid showing the module relationships.
4. Provide a Markdown table of affected components and suggested test suites to run.`;

  const result = streamText({
    model,
    prompt,
    temperature: 0.2,
  });

  let fullText = "";
  for await (const chunk of result.textStream) {
    fullText += chunk;
    params.onChunk?.(chunk);
  }

  return {
    id: "tab-dependency-tracer",
    title: "Dependency Blast Radius",
    type: "dependency_tracer",
    icon: "network",
    summary: `Traced dependency graph and blast radius for ${params.entryFile || "core modules"}.`,
    markdown: fullText,
    status: "completed",
  };
}
