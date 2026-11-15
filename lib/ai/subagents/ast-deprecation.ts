import { streamText } from "ai";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";
import { buildGroundedRulesBlock } from "./grounding";

export interface AstScanParams {
  tabId?: string;
  tabTitle?: string;
  repoName: string;
  targetFiles?: string[];
  focusPackage?: string;
  groundedContext?: string;
  onChunk?: (delta: string) => void;
}

export async function runAstDeprecationSubAgent(params: AstScanParams): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are the Specialized AST Deprecation Auditor Sub-Agent in Graft Modernization Engine.
Target Repository: "${params.repoName}".
Target Files/Scope: ${params.targetFiles?.join(", ") || "Inspected Repository Files"}.
Focus Area: ${params.focusPackage || "Actual frameworks and packages detected in package.json and source files"}.
${buildGroundedRulesBlock(params.groundedContext)}

TASK:
Perform a strictly factual AST and API deprecation audit based ONLY on the retrieved files and findings above.
1. Inspect the actual stack in \`package.json\` and the real imports/APIs in the retrieved files.
2. For each real issue or verified deprecation finding discovered, provide:
   - Exact File Path & Line Numbers observed
   - Actual Symbol / API & Modern Replacement (with severity: \`CRITICAL\` | \`WARNING\` | \`INFO\`)
   - Concrete \`\`\`diff block using \`-\` and \`+\` lines based on real code from the file
3. If the inspected files show clean, modern usage with no deprecations, state that truthfully and summarize verified versions and code health instead of fabricating bugs.
4. End with a GFM Markdown summary table and prioritized action list.`;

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

  const repoShort = params.repoName.split("/").pop() || params.repoName;

  return {
    id: params.tabId || `tab-ast-${repoShort}-${Date.now()}`,
    title: params.tabTitle || (repoShort ? `AST: ${repoShort.slice(0, 16)}` : "AST Deprecations"),
    type: "ast_deprecation",
    icon: "file-code",
    summary: `AST audit identified deprecated patterns across ${params.targetFiles?.length || "core"} modules.`,
    markdown: fullText,
    status: "completed",
  };
}
