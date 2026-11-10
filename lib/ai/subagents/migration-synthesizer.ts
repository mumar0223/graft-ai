import { streamText } from "ai";
import { getVertexModel } from "../vertex-client";
import type { SubAgentResultTab } from "../types";

export interface MigrationSynthParams {
  repoName: string;
  targetFramework?: string;
  filesToMigrate?: string[];
  onChunk?: (delta: string) => void;
}

export async function runMigrationSynthesizerSubAgent(params: MigrationSynthParams): Promise<SubAgentResultTab> {
  const model = getVertexModel();

  const prompt = `You are the Specialized Migration Synthesizer Sub-Agent in Graft Modernization Engine.
Target Repository: "${params.repoName}".
Target Framework Upgrade: "${params.targetFramework || "Next.js 16 App Router & React 19"}".
Files to Modernize: ${params.filesToMigrate?.join(", ") || "Key flagged files"}.

TASK:
1. Synthesize verified code replacements and AST migration recipes.
2. Provide unified Git diff blocks \`\`\`diff ready for automated PR creation.
3. Include package.json dependency bumps and migration verification steps.`;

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
    id: "tab-migration-synth",
    title: "Migration Studio PR",
    type: "migration_synth",
    icon: "git-pull-request",
    summary: `Synthesized verified PR migration recipes for ${params.repoName}.`,
    markdown: fullText,
    status: "completed",
  };
}
