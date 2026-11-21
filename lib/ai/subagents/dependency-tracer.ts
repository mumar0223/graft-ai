import { streamTextWithRetry } from "../autonomous-runner";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";
import { buildGroundedRulesBlock } from "./grounding";

export interface DependencyTraceParams {
  tabId?: string;
  tabTitle?: string;
  repoName: string;
  entryFile?: string;
  depth?: number;
  groundedContext?: string;
  onChunk?: (delta: string) => void;
}

export async function runDependencyTracerSubAgent(params: DependencyTraceParams): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are the Specialized Dependency Tracer & Blast Radius Sub-Agent in Graft Modernization Engine.
Target Repository: "${params.repoName}".
Entry Point / Target Module: "${params.entryFile || "Core inspected modules"}".
${buildGroundedRulesBlock(params.groundedContext)}

TASK:
1. Trace ONLY the real upstream callers, imports, exports, and downstream dependencies visible in VERIFIED DEPENDENCY GRAPH EDGES and RETRIEVED SOURCE CODE above.
2. Assess the real blast radius if the target module is modified or upgraded.
3. Include a valid Mermaid flowchart fenced in \`\`\`mermaid showing only verified module nodes and edges (always quote labels with spaces/slashes/parens: e.g. \`A["src/bot.ts"]\`).
4. Provide a standard GFM Markdown table of affected verified files, symbols imported/exported, and recommended verification checks.`;

  const fullText = await streamTextWithRetry(
    {
      model,
      prompt,
      temperature: 0.2,
      onChunk: params.onChunk,
    },
    { label: "Dependency Tracer SubAgent" }
  );

  const repoShort = params.repoName.split("/").pop() || params.repoName;

  return {
    id: params.tabId || `tab-dep-${repoShort}-${Date.now()}`,
    title: params.tabTitle || (repoShort ? `Deps: ${repoShort.slice(0, 16)}` : "Dependency Blast Radius"),
    type: "dependency_tracer",
    icon: "network",
    summary: `Traced dependency graph and blast radius for ${params.entryFile || "core modules"}.`,
    markdown: fullText,
    status: "completed",
  };
}
