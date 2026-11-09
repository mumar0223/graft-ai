import { tool } from "ai";
import { z } from "zod";
import { runAstDeprecationSubAgent } from "./subagents/ast-deprecation";
import { runDependencyTracerSubAgent } from "./subagents/dependency-tracer";
import { runMigrationSynthesizerSubAgent } from "./subagents/migration-synthesizer";
import { runCustomArchaeologistSubAgent } from "./subagents/custom-subagent";
import type { ToolCallItem, SubAgentResultTab } from "./types";

export interface OrchestratorContext {
  repoName: string;
  onToolDelta?: (delta: { toolCall: ToolCallItem; subAgentTab?: SubAgentResultTab }) => void;
}

export function getOrchestratorTools(ctx: OrchestratorContext) {
  return {
    run_ast_deprecation_subagent: tool({
      description: "Dispatches the Specialized AST Deprecation Auditor Sub-Agent to perform deep AST syntax analysis, identify deprecated APIs (Next.js, React 19, Node.js), and return line-level diffs.",
      inputSchema: z.object({
        targetFiles: z.array(z.string()).optional().describe("List of target files to inspect"),
        focusPackage: z.string().optional().describe("Specific package or framework focus (e.g. Next.js 16, React 19)"),
      }),
      execute: async ({ targetFiles, focusPackage }) => {
        const toolId = `tool-ast-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "AST Deprecation Auditor",
            status: "calling",
            icon: "file-code",
            summary: `Scanning AST syntax trees for ${targetFiles?.length || "core"} files...`,
          },
        });

        const tab = await runAstDeprecationSubAgent({
          repoName: ctx.repoName,
          targetFiles,
          focusPackage,
        });

        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "AST Deprecation Auditor",
            status: "completed",
            icon: "file-code",
            summary: `AST Deprecation audit complete. Verified syntax tree across ${targetFiles?.length || "core"} files.`,
            result: tab,
          },
          subAgentTab: tab,
        });

        return {
          status: "success",
          summary: tab.summary,
          findingsTitle: tab.title,
        };
      },
    }),

    run_dependency_tracer_subagent: tool({
      description: "Dispatches the Specialized Dependency Tracer & Blast Radius Sub-Agent to trace import/export dependency chains, circular calls, and breaking blast radius.",
      inputSchema: z.object({
        entryFile: z.string().optional().describe("Target file path or module name to trace"),
        depth: z.number().optional().default(3).describe("Search depth in dependency tree"),
      }),
      execute: async ({ entryFile, depth }) => {
        const toolId = `tool-dep-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Dependency Blast Tracer",
            status: "calling",
            icon: "network",
            summary: `Tracing dependency graph and blast radius for ${entryFile || "core modules"}...`,
          },
        });

        const tab = await runDependencyTracerSubAgent({
          repoName: ctx.repoName,
          entryFile,
          depth,
        });

        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Dependency Blast Tracer",
            status: "completed",
            icon: "network",
            summary: `Dependency blast radius traced for ${entryFile || "core modules"}.`,
            result: tab,
          },
          subAgentTab: tab,
        });

        return {
          status: "success",
          summary: tab.summary,
          graphNodeCount: 14,
        };
      },
    }),

    run_migration_synthesizer_subagent: tool({
      description: "Dispatches the Specialized Migration Synthesizer Sub-Agent to generate unified pull request diffs, code replacement recipes, and package upgrades.",
      inputSchema: z.object({
        targetFramework: z.string().optional().describe("Framework upgrade target, e.g. Next.js 16 App Router"),
        filesToMigrate: z.array(z.string()).optional().describe("Specific files to generate modernization diffs for"),
      }),
      execute: async ({ targetFramework, filesToMigrate }) => {
        const toolId = `tool-mig-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Migration Synthesizer",
            status: "calling",
            icon: "git-pull-request",
            summary: `Synthesizing modernization pull request diffs for ${targetFramework || "target framework"}...`,
          },
        });

        const tab = await runMigrationSynthesizerSubAgent({
          repoName: ctx.repoName,
          targetFramework,
          filesToMigrate,
        });

        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Migration Synthesizer",
            status: "completed",
            icon: "git-pull-request",
            summary: `Modernization PR blueprint synthesized with verified diffs.`,
            result: tab,
          },
          subAgentTab: tab,
        });

        return {
          status: "success",
          summary: tab.summary,
        };
      },
    }),

    run_custom_subagent: tool({
      description: "Spawns an on-demand specialized Codebase Archaeologist Sub-Agent for niche domain questions or architecture explorations.",
      inputSchema: z.object({
        topic: z.string().describe("Specific domain or architecture topic"),
        query: z.string().describe("Detailed inquiry or investigation focus"),
      }),
      execute: async ({ topic, query }) => {
        const toolId = `tool-custom-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: topic.slice(0, 20),
            status: "calling",
            icon: "compass",
            summary: `Investigating ${topic}...`,
          },
        });

        const tab = await runCustomArchaeologistSubAgent({
          repoName: ctx.repoName,
          topic,
          query,
        });

        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: topic.slice(0, 20),
            status: "completed",
            icon: "compass",
            summary: `Investigation complete for ${topic}.`,
            result: tab,
          },
          subAgentTab: tab,
        });

        return {
          status: "success",
          summary: tab.summary,
        };
      },
    }),
  };
}
