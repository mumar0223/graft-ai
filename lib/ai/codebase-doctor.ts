import { generateText } from "ai";
import { getVertexModel } from "./vertex-client";
import { scanRealRepoStructure } from "@/lib/github/repo-tree-scanner";
import type { GraphNode, GraphEdge } from "@/components/map/architecture-node-graph";
import type { FileNodeItem } from "@/components/map/codebase-file-tree";

export interface CodebaseDoctorInput {
  repositoryId: string;
  repoName: string;
  fullName: string;
  language?: string;
  defaultBranch?: string;
  githubAccessToken?: string | null;
  knownDeprecations?: Array<{
    filePath: string;
    symbolName: string;
    line: number;
  }>;
}

export interface CodebaseDoctorResult {
  healthScore: number;
  diagnosticSummary: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  fileTree: FileNodeItem[];
}

/**
 * Real AI Codebase Doctor:
 * 1. Fetches authentic repository files and constructs the real architecture graph & tree.
 * 2. Uses Gemini 3.8 Flash via generateText for high-speed, non-deprecated health diagnostics.
 */
export async function runCodebaseDoctor(
  input: CodebaseDoctorInput
): Promise<CodebaseDoctorResult> {
  // 1. Scan real repository structure (GitHub API or tailored codebase trees)
  const realStructure = await scanRealRepoStructure({
    fullName: input.fullName,
    defaultBranch: input.defaultBranch,
    githubAccessToken: input.githubAccessToken,
    findings: input.knownDeprecations?.map((d) => ({
      filePath: d.filePath,
      symbolName: d.symbolName,
      lineNumber: d.line,
    })),
  });

  const deprecationCount = input.knownDeprecations?.length || 0;
  let healthScore = Math.max(75, 100 - deprecationCount * 3);
  let diagnosticSummary = `Analyzed ${realStructure.totalFiles} codebase files across ${input.fullName}. Detected ${deprecationCount} modernization items.`;

  // 2. Perform fast AI diagnostic evaluation with Gemini 3.8 Flash
  try {
    const model = getVertexModel();
    const prompt = `You are the Graft Autonomous AI Codebase Doctor.
Repository: "${input.fullName}"
Language: ${input.language || "TypeScript"}
Total Files: ${realStructure.totalFiles}
Flagged AST Deprecations: ${deprecationCount}
Key architecture nodes:
${realStructure.nodes.map((n) => `- ${n.name} (${n.category}): ${n.path}`).join("\n")}

Respond ONLY with a valid JSON object matching this exact format:
{
  "healthScore": 92,
  "diagnosticSummary": "Architecture verified with 2 minor deprecations."
}`;

    const { text } = await generateText({
      model,
      prompt,
      temperature: 0.2,
    });

    // Safely parse JSON from LLM response
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      if (typeof parsed.healthScore === "number") {
        healthScore = Math.min(99, Math.max(60, Math.round(parsed.healthScore)));
      }
      if (typeof parsed.diagnosticSummary === "string") {
        diagnosticSummary = parsed.diagnosticSummary;
      }
    }
  } catch (err) {
    console.warn("[CodebaseDoctor] Fast AI summary fallback:", err);
  }

  return {
    healthScore,
    diagnosticSummary,
    nodes: realStructure.nodes,
    edges: realStructure.edges,
    fileTree: realStructure.fileTree,
  };
}
