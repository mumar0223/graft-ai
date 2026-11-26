import { generateText } from "ai";
import { withAiRetry } from "./autonomous-runner";
import { getVertexModel } from "./vertex-client";
import { scanRealRepoStructure } from "@/lib/github/repo-tree-scanner";
import { auditRepositoryDependencies } from "@/lib/tools/dependency-scanner";
import {
  computeHealthScore,
  explainHealthScore,
  type HealthSignals,
} from "@/lib/automation/health-score";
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
  /**
   * Counted scan results for the health score. The pipeline passes these from
   * Stages 1–2; without them the doctor runs its own dependency audit.
   */
  signals?: HealthSignals;
}

export interface CodebaseDoctorResult {
  healthScore: number;
  /** How the score was computed, e.g. "100 − 2 code finding×4 = 92". */
  healthBreakdown: string;
  diagnosticSummary: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
  fileTree: FileNodeItem[];
  /** Whether the real GitHub tree could be read. When false, the graph is empty. */
  treeRead: boolean;
}

const MANIFEST_FILE = /(^|\/)(package\.json|requirements\.txt|pyproject\.toml|Cargo\.toml|go\.mod)$/i;

/**
 * Codebase Doctor:
 * 1. Reads the real repository tree from GitHub and builds the architecture graph and file tree.
 * 2. Computes a deterministic health score from counted problems (`computeHealthScore`).
 * 3. Asks Gemini only for a one-sentence summary of those numbers; Gemini never sets the score.
 */
export async function runCodebaseDoctor(
  input: CodebaseDoctorInput
): Promise<CodebaseDoctorResult> {
  // 1. Real repository structure from GitHub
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
  const treeRead = realStructure.sourcePaths.length > 0;

  // 2. Counted signals: from the pipeline when provided, otherwise a live dependency audit
  let signals: HealthSignals;
  if (input.signals) {
    signals = input.signals;
  } else {
    const codeFindings = (input.knownDeprecations ?? []).filter((d) => !MANIFEST_FILE.test(d.filePath)).length;
    signals = { codeFindings, deprecatedPackages: 0, majorUpgrades: 0, minorPatchUpgrades: 0 };
    try {
      const depAudit = await auditRepositoryDependencies({
        fullName: input.fullName,
        defaultBranch: input.defaultBranch,
        githubAccessToken: input.githubAccessToken,
      });
      signals = {
        codeFindings,
        deprecatedPackages: depAudit.deprecatedCount,
        majorUpgrades: depAudit.majorDriftCount,
        minorPatchUpgrades: Math.max(0, depAudit.outdatedCount - depAudit.majorDriftCount),
      };
    } catch {
      // Without registry data the score reflects code findings only.
    }
  }

  const healthScore = computeHealthScore(signals);
  const healthBreakdown = explainHealthScore(signals);
  let diagnosticSummary = treeRead
    ? `Read ${realStructure.sourcePaths.length} source files in ${input.fullName}: ${signals.codeFindings} code findings, ${signals.majorUpgrades} major and ${signals.minorPatchUpgrades} minor/patch upgrades, ${signals.deprecatedPackages} deprecated packages. Health ${healthBreakdown}.`
    : `Could not read the GitHub tree for ${input.fullName}, so the architecture graph is empty. Health ${healthBreakdown}.`;

  // 3. Gemini writes a one-sentence summary of the real numbers (optional)
  if (treeRead) {
    try {
      const prompt = `Summarize this repository health check in one plain sentence (max 30 words). Use only these facts and do not invent numbers.
Repository: ${input.fullName} (${input.language || "TypeScript"})
Source files read: ${realStructure.sourcePaths.length}
Deprecated-API code findings: ${signals.codeFindings}
Major-version upgrades available: ${signals.majorUpgrades}
Minor/patch upgrades available: ${signals.minorPatchUpgrades}
Deprecated packages: ${signals.deprecatedPackages}
Health score (computed, do not change it): ${healthScore}/100`;
      const { text } = await withAiRetry(
        () => generateText({ model: getVertexModel(), prompt, temperature: 0.2 }),
        { label: "Codebase Doctor Summary" }
      );
      const sentence = text.trim().split("\n")[0]?.slice(0, 300);
      if (sentence) diagnosticSummary = sentence;
    } catch {
      // Keep the factual summary above.
    }
  }

  return {
    healthScore,
    healthBreakdown,
    diagnosticSummary,
    nodes: realStructure.nodes,
    edges: realStructure.edges,
    fileTree: realStructure.fileTree,
    treeRead,
  };
}
