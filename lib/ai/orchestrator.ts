import { tool } from "ai";
import { z } from "zod";
import { runAstDeprecationSubAgent } from "./subagents/ast-deprecation";
import { runDependencyTracerSubAgent } from "./subagents/dependency-tracer";
import { runMigrationSynthesizerSubAgent } from "./subagents/migration-synthesizer";
import { runCustomArchaeologistSubAgent } from "./subagents/custom-subagent";
import { universalSearch } from "./tools/universal-search";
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

        try {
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
        } catch (err: any) {
          const errMsg = err?.message || "AST syntax audit execution failed";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "AST Deprecation Auditor",
              status: "error",
              icon: "file-code",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "AST Deprecation Auditor",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    run_dependency_tracer_subagent: tool({
      description: "Dispatches the Dependency Graph Tracer Sub-Agent to map caller/callee chains, identify circular dependencies, and calculate upgrade blast radius.",
      inputSchema: z.object({
        entryFile: z.string().describe("Root or entry point file to trace"),
        depth: z.number().optional().describe("Maximum traversal depth (default 3)"),
      }),
      execute: async ({ entryFile, depth = 3 }) => {
        const toolId = `tool-dep-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Dependency Tracer",
            status: "calling",
            icon: "network",
            summary: `Tracing call graphs and dependencies for ${entryFile}...`,
          },
        });

        try {
          const tab = await runDependencyTracerSubAgent({
            repoName: ctx.repoName,
            entryFile,
            depth,
          });

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Dependency Tracer",
              status: "completed",
              icon: "network",
              summary: `Dependency blast radius evaluated. Traced dependencies for ${entryFile}.`,
              result: tab,
            },
            subAgentTab: tab,
          });

          return {
            status: "success",
            summary: tab.summary,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Dependency blast radius analysis failed";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Dependency Tracer",
              status: "error",
              icon: "network",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Dependency Tracer",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    run_migration_synthesizer_subagent: tool({
      description: "Dispatches the Migration Synthesizer Sub-Agent to generate complete modern code refactors, pull request patches, and step-by-step upgrade recipes.",
      inputSchema: z.object({
        targetFramework: z.string().describe("Target modern framework version (e.g. Next.js 16, React 19, Prisma 7)"),
        filesToMigrate: z.array(z.string()).describe("List of files requiring patch synthesis"),
      }),
      execute: async ({ targetFramework, filesToMigrate }) => {
        const toolId = `tool-mig-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Migration Synthesizer",
            status: "calling",
            icon: "git-pull-request",
            summary: `Synthesizing upgrade diffs for ${targetFramework}...`,
          },
        });

        try {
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
        } catch (err: any) {
          const errMsg = err?.message || "Migration PR synthesis failed";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Migration Synthesizer",
              status: "error",
              icon: "git-pull-request",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Migration Synthesizer",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    universal_codebase_web_search: tool({
      description: "Universal search tool that queries Exa API and SerpApi for real-time web documentation, official migration guides, breaking changes, and code snippets.",
      inputSchema: z.object({
        query: z.string().describe("Search query (e.g. 'Next.js 16 shallow routing replacement', 'React 19 forwardRef')"),
      }),
      execute: async ({ query }) => {
        const toolId = `tool-search-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Universal Web Search",
            status: "calling",
            icon: "compass",
            summary: `Searching web documentation for "${query}"...`,
          },
        });

        try {
          const searchRes = await universalSearch(query, 5);
          if (!searchRes.success) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Universal Web Search",
                status: "error",
                icon: "compass",
                summary: `Search failed: ${searchRes.error}`,
              },
            });

            return {
              status: "error",
              tool: "Universal Web Search",
              error: searchRes.error,
              canRetry: true,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Universal Web Search",
              status: "completed",
              icon: "compass",
              summary: `Retrieved ${searchRes.results.length} documentation references for "${query}".`,
            },
          });

          return {
            status: "success",
            query,
            results: searchRes.results,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Universal search request failed";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Universal Web Search",
              status: "error",
              icon: "compass",
              summary: `Search failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Universal Web Search",
            error: errMsg,
            canRetry: true,
          };
        }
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

        try {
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
        } catch (err: any) {
          const errMsg = err?.message || `Investigation failed for ${topic}`;
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: topic.slice(0, 20),
              status: "error",
              icon: "compass",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: topic.slice(0, 20),
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),
  };
}
