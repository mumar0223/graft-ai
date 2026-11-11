import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { inngest } from "@/lib/inngest/client";
import { runAstDeprecationSubAgent } from "./subagents/ast-deprecation";
import { runDependencyTracerSubAgent } from "./subagents/dependency-tracer";
import { runMigrationSynthesizerSubAgent } from "./subagents/migration-synthesizer";
import { runCustomArchaeologistSubAgent } from "./subagents/custom-subagent";
import { universalSearch } from "./tools/universal-search";
import { runCodebaseDoctor } from "./codebase-doctor";
import type { ToolCallItem, SubAgentResultTab } from "./types";

export interface StudioInteractiveUi {
  type: "repo_selector" | "stage_runner" | "schedule_picker";
  toolId: string;
  data: any;
  status: "pending" | "submitted";
  selected?: any;
}

export interface StudioToolContext {
  userId: string;
  onToolDelta?: (delta: {
    toolCall: ToolCallItem;
    subAgentTab?: SubAgentResultTab;
    interactiveUi?: StudioInteractiveUi;
  }) => void;
}

function makeTabStreamer(
  ctx: StudioToolContext,
  initialTab: SubAgentResultTab,
  initialToolCall: ToolCallItem
) {
  let lastEmitTime = 0;
  let accumulatedMarkdown = "";

  // 1. Initial emit: Mount the tab IMMEDIATELY in the client UI with status: "calling"
  ctx.onToolDelta?.({
    toolCall: { ...initialToolCall, status: "calling" },
    subAgentTab: { ...initialTab, markdown: "", status: "calling" },
  });

  return {
    onChunk: (chunk: string) => {
      accumulatedMarkdown += chunk;
      const now = Date.now();
      // Throttle delta emissions to 60ms for smooth live streaming
      if (now - lastEmitTime >= 60) {
        lastEmitTime = now;
        ctx.onToolDelta?.({
          toolCall: { ...initialToolCall, status: "calling" },
          subAgentTab: {
            ...initialTab,
            markdown: accumulatedMarkdown,
            status: "calling",
          },
        });
      }
    },
    finalize: (finalTab: SubAgentResultTab) => {
      ctx.onToolDelta?.({
        toolCall: {
          ...initialToolCall,
          status: "completed",
          summary: finalTab.summary || initialToolCall.summary,
          result: finalTab,
        },
        subAgentTab: {
          ...finalTab,
          markdown: finalTab.markdown || accumulatedMarkdown,
          status: "completed",
        },
      });
    },
  };
}

export function getStudioTools(ctx: StudioToolContext) {
  return {
    ask_repository_selection: tool({
      description:
        "Invokes the in-chat interactive repository selector. Use this whenever the user wants to audit, modernize, or inspect a codebase but hasn't explicitly specified which connected repository to work on, or when multiple matches exist. Renders an interactive searchable dropdown in the chat stream with live health telemetry.",
      inputSchema: z.object({
        query: z
          .string()
          .optional()
          .describe("Optional repository name or keyword to pre-filter"),
        reason: z
          .string()
          .optional()
          .describe("Contextual message explaining why repo selection is needed"),
      }),
      execute: async ({ query, reason }) => {
        const toolId = `tool-repo-select-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Repository Selector",
            status: "calling",
            icon: "network",
            summary: "Fetching connected repositories...",
          },
        });

        try {
          const repos = await prisma.repository.findMany({
            where: { userId: ctx.userId },
            select: {
              id: true,
              name: true,
              fullName: true,
              defaultBranch: true,
              language: true,
              healthScore: true,
              outdatedDepsCount: true,
              deprecatedApisCount: true,
              scanFrequency: true,
            },
            orderBy: { updatedAt: "desc" },
          });

          if (repos.length === 0) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Repository Selector",
                status: "error",
                icon: "network",
                summary: "No repositories currently connected to Graft.",
              },
            });
            return {
              status: "error",
              tool: "Repository Selector",
              error: "No connected repositories found in Graft. Please connect a repository first in the Connect Repos page.",
              canRetry: false,
            };
          }

          // Filter by query if provided
          let filtered = repos;
          if (query && query.trim()) {
            const q = query.toLowerCase();
            const matched = repos.filter(
              (r) =>
                r.name.toLowerCase().includes(q) ||
                r.fullName.toLowerCase().includes(q)
            );
            if (matched.length > 0) filtered = matched;
          }

          const interactivePayload: StudioInteractiveUi = {
            type: "repo_selector",
            toolId,
            data: {
              reason:
                reason ||
                "Select a connected repository to begin autonomous inspection and modernization:",
              repositories: filtered.map((r) => ({
                id: r.id,
                name: r.name,
                fullName: r.fullName,
                branch: r.defaultBranch || "main",
                language: r.language || "TypeScript",
                healthScore: r.healthScore,
                deprecatedApisCount: r.deprecatedApisCount,
                outdatedDepsCount: r.outdatedDepsCount,
              })),
            },
            status: "pending",
          };

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Repository Selector",
              status: "completed",
              icon: "network",
              summary: `Loaded ${filtered.length} connected repositories for selection.`,
              result: interactivePayload,
            },
            interactiveUi: interactivePayload,
          });

          return {
            status: "waiting_for_user_selection",
            repositoriesAvailable: filtered.map((r) => r.fullName),
            message: "Interactive repository selector displayed in chat. Awaiting developer confirmation.",
          };
        } catch (err: any) {
          const errMsg = err?.message || "Failed to fetch connected repositories";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Repository Selector",
              status: "error",
              icon: "network",
              summary: `Failed: ${errMsg}`,
            },
          });
          return {
            status: "error",
            tool: "Repository Selector",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    run_ast_deprecation_subagent: tool({
      description:
        "Awakens the Specialized AST Deprecation Auditor Sub-Agent. Traverses syntax trees, flags deprecated framework APIs (Next.js 15/16 App Router, React 19 forwardRef, Node.js buffer methods), and outputs precise code diff blocks.",
      inputSchema: z.object({
        repoName: z.string().describe("Target repository name or full name"),
        targetFiles: z.array(z.string()).optional().describe("Specific files to audit"),
        focusPackage: z.string().optional().describe("Package focus (e.g. Next.js 16, React 19, Prisma 7)"),
      }),
      execute: async ({ repoName, targetFiles, focusPackage }) => {
        const toolId = `tool-ast-${Date.now()}`;
        const initialTab: SubAgentResultTab = {
          id: "tab-ast-deprecation",
          title: "AST Deprecations",
          type: "ast_deprecation",
          icon: "file-code",
          summary: `Auditing AST syntax trees for ${repoName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: "AST Deprecation Auditor",
          status: "calling",
          icon: "file-code",
          summary: `Auditing AST syntax trees for ${repoName}...`,
        };

        const streamer = makeTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const tab = await runAstDeprecationSubAgent({
            repoName,
            targetFiles,
            focusPackage,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab);

          return {
            status: "success",
            repoName,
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
      description:
        "Awakens the Specialized Dependency Tracer Sub-Agent. Generates call graph blast radius, caller/callee trees, and an architectural Mermaid diagram.",
      inputSchema: z.object({
        repoName: z.string().describe("Target repository name"),
        entryFile: z.string().describe("Target file or core module to trace"),
        depth: z.number().optional().describe("Graph traversal depth (default 3)"),
      }),
      execute: async ({ repoName, entryFile, depth = 3 }) => {
        const toolId = `tool-dep-${Date.now()}`;
        const initialTab: SubAgentResultTab = {
          id: "tab-dependency-tracer",
          title: "Dependency Blast Radius",
          type: "dependency_tracer",
          icon: "network",
          summary: `Tracing call graphs for ${entryFile} in ${repoName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: "Dependency Tracer",
          status: "calling",
          icon: "network",
          summary: `Tracing call graphs for ${entryFile} in ${repoName}...`,
        };

        const streamer = makeTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const tab = await runDependencyTracerSubAgent({
            repoName,
            entryFile,
            depth,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab);

          return {
            status: "success",
            repoName,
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
      description:
        "Awakens the Specialized Migration Synthesizer Sub-Agent. Generates production-ready unified Git diffs and automated PR blueprints for framework modernization.",
      inputSchema: z.object({
        repoName: z.string().describe("Target repository name"),
        targetFramework: z.string().describe("Target framework version (e.g. Next.js 16, React 19)"),
        filesToMigrate: z.array(z.string()).describe("List of files to synthesize diffs for"),
      }),
      execute: async ({ repoName, targetFramework, filesToMigrate }) => {
        const toolId = `tool-mig-${Date.now()}`;
        const initialTab: SubAgentResultTab = {
          id: "tab-migration-synth",
          title: "Migration Studio PR",
          type: "migration_synth",
          icon: "git-pull-request",
          summary: `Synthesizing PR upgrade diffs for ${targetFramework}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: "Migration Synthesizer",
          status: "calling",
          icon: "git-pull-request",
          summary: `Synthesizing PR upgrade diffs for ${targetFramework}...`,
        };

        const streamer = makeTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const tab = await runMigrationSynthesizerSubAgent({
            repoName,
            targetFramework,
            filesToMigrate,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab);

          return {
            status: "success",
            repoName,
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
      description:
        "Searches official web documentation and GitHub issues via Exa and SerpApi for real-time migration guides, breaking changes, and API replacements.",
      inputSchema: z.object({
        query: z.string().describe("Search query (e.g. 'Next.js 16 shallow routing', 'React 19 action state')"),
      }),
      execute: async ({ query }) => {
        const toolId = `tool-search-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Universal Web Search",
            status: "calling",
            icon: "compass",
            summary: `Searching official documentation for "${query}"...`,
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

    run_pipeline_stage: tool({
      description:
        "Awakens ANY specific stage of the Graft Autonomous Modernization Pipeline (Stage 1: Dependency Sentinel, Stage 2: AST Deprecation Auditor, Stage 3: Blast Radius Tracer, Stage 4: Migration Synthesizer, Stage 5: Verification & PR Dispatcher) or executes the complete multi-stage sweep for a target repository.",
      inputSchema: z.object({
        repositoryName: z.string().describe("Target repository name or full name"),
        stageNumber: z
          .number()
          .min(1)
          .max(5)
          .describe("Pipeline stage to run: 1=Dependency Sentinel, 2=AST Auditor, 3=Blast Radius, 4=Migration Synth, 5=PR Dispatcher"),
        runFullPipeline: z
          .boolean()
          .optional()
          .describe("If true, runs through all subsequent stages sequentially"),
      }),
      execute: async ({ repositoryName, stageNumber, runFullPipeline = false }) => {
        const stageNames: Record<number, string> = {
          1: "Dependency Sentinel",
          2: "AST Deprecation Auditor",
          3: "Blast Radius Tracer",
          4: "Migration Synthesizer",
          5: "Verification & PR Dispatcher",
        };
        const stageName = stageNames[stageNumber] || "Pipeline Modernization";

        const toolId = `tool-stage-${stageNumber}-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: `Pipeline Stage ${stageNumber}: ${stageName}`,
            status: "calling",
            icon: "file-code",
            summary: `Dispatching Stage ${stageNumber} (${stageName}) for ${repositoryName}...`,
          },
        });

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
          });

          if (!repo) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: `Stage ${stageNumber}: ${stageName}`,
                status: "error",
                icon: "file-code",
                summary: `Repository "${repositoryName}" not found in your connected repositories.`,
              },
            });
            return {
              status: "error",
              tool: `Stage ${stageNumber}: ${stageName}`,
              error: `Repository "${repositoryName}" not found. Please connect it first or select an existing one.`,
              canRetry: true,
            };
          }

          // Create active ScanJob in PostgreSQL
          const scanJob = await prisma.scanJob.create({
            data: {
              userId: ctx.userId,
              repositoryId: repo.id,
              status: "RUNNING",
              stage: stageNumber,
              currentStageName: stageName,
              triggeredBy: "STUDIO_AI",
              summary: runFullPipeline
                ? `Autonomous 5-Stage Modernization Sweep triggered via Agent Studio`
                : `Stage ${stageNumber} (${stageName}) triggered via Agent Studio`,
              stageLogs: {
                [`stage${stageNumber}`]: {
                  logs: [`[${stageName}] Initialized from Agent Studio for ${repo.fullName}`],
                  status: "running",
                  startedAt: new Date().toISOString(),
                },
              },
            },
          });

          // Send real Inngest durable job event
          let inngestWarning: string | null = null;
          try {
            await inngest.send({
              name: "repo/modernize.requested",
              data: {
                repositoryId: repo.id,
                scanJobId: scanJob.id,
              },
            });
          } catch (inngestErr: any) {
            console.warn("[StudioTools] Inngest local trigger warning:", inngestErr);
            inngestWarning = inngestErr?.message || "ECONNREFUSED 127.0.0.1:8288";
          }

          if (inngestWarning) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: `Stage ${stageNumber}: ${stageName}`,
                status: "completed",
                icon: "file-code",
                summary: `Stage ${stageNumber} (${stageName}) recorded (Job ID: ${scanJob.id.slice(0, 8)}). Notice: Inngest worker offline.`,
              },
            });

            return {
              status: "warning",
              scanJobId: scanJob.id,
              repository: repo.fullName,
              stageNumber,
              stageName,
              runFullPipeline,
              warning: `Inngest modernization worker is offline (${inngestWarning}). The scan job (${scanJob.id.slice(0, 8)}) was recorded in PostgreSQL, but background execution could not be triggered immediately. Run 'npm run inngest' to start the local Inngest dev server.`,
              summary: `Stage ${stageNumber} (${stageName}) recorded in database for repository ${repo.fullName}, but Inngest worker was unreachable.`,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: `Stage ${stageNumber}: ${stageName}`,
              status: "completed",
              icon: "file-code",
              summary: `Stage ${stageNumber} (${stageName}) successfully initiated (Job ID: ${scanJob.id.slice(0, 8)}).`,
            },
          });

          return {
            status: "success",
            scanJobId: scanJob.id,
            repository: repo.fullName,
            stageNumber,
            stageName,
            runFullPipeline,
            summary: `Stage ${stageNumber} (${stageName}) has been awakened for repository ${repo.fullName}.`,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Failed to trigger pipeline stage";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: `Stage ${stageNumber}: ${stageName}`,
              status: "error",
              icon: "file-code",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: `Stage ${stageNumber}: ${stageName}`,
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    trigger_repository_sweep: tool({
      description:
        "Triggers a complete full-codebase autonomous modernization sweep across all 5 stages for a repository.",
      inputSchema: z.object({
        repositoryName: z.string().describe("Name or fullName of the target repository"),
      }),
      execute: async ({ repositoryName }) => {
        const toolId = `tool-sweep-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Repository Sweep",
            status: "calling",
            icon: "file-code",
            summary: `Initializing autonomous 5-stage sweep for ${repositoryName}...`,
          },
        });

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
          });

          if (!repo) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Repository Sweep",
                status: "error",
                icon: "file-code",
                summary: `Repository "${repositoryName}" not found.`,
              },
            });
            return {
              status: "error",
              tool: "Repository Sweep",
              error: `Repository "${repositoryName}" was not found in your connected repositories.`,
              canRetry: true,
            };
          }

          const scanJob = await prisma.scanJob.create({
            data: {
              userId: ctx.userId,
              repositoryId: repo.id,
              status: "RUNNING",
              stage: 1,
              currentStageName: "Dependency Sentinel",
              triggeredBy: "STUDIO_AI",
              summary: `Live Autonomous 5-Stage Sweep for ${repo.fullName}`,
            },
          });

          let inngestWarning: string | null = null;
          try {
            await inngest.send({
              name: "repo/modernize.requested",
              data: {
                repositoryId: repo.id,
                scanJobId: scanJob.id,
              },
            });
          } catch (inngestErr: any) {
            console.warn("[StudioTools] Inngest sweep warning:", inngestErr);
            inngestWarning = inngestErr?.message || "ECONNREFUSED 127.0.0.1:8288";
          }

          if (inngestWarning) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Repository Sweep",
                status: "completed",
                icon: "file-code",
                summary: `Autonomous sweep recorded for ${repo.fullName} (Job ID: ${scanJob.id.slice(0, 8)}). Notice: Inngest worker offline.`,
              },
            });

            return {
              status: "warning",
              scanJobId: scanJob.id,
              repository: repo.fullName,
              warning: `Inngest modernization worker is offline (${inngestWarning}). The scan job (${scanJob.id.slice(0, 8)}) was recorded in PostgreSQL, but autonomous background stages could not be dispatched. Run 'npm run inngest' to start the local Inngest dev server.`,
              summary: `Autonomous sweep recorded in database for ${repo.fullName}, but background dispatch is paused because Inngest local worker is offline.`,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Repository Sweep",
              status: "completed",
              icon: "file-code",
              summary: `Full 5-stage sweep running for ${repo.fullName}.`,
            },
          });

          return {
            status: "success",
            scanJobId: scanJob.id,
            repository: repo.fullName,
            summary: `Autonomous sweep awakened across ${repo.fullName}. Dependency Sentinel is scanning package manifests.`,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Failed to trigger sweep";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Repository Sweep",
              status: "error",
              icon: "file-code",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Repository Sweep",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    set_repository_schedule: tool({
      description:
        "Configures or updates the automated sweep schedule for a repository (nightly, weekly, manual, hour, minute, AM/PM).",
      inputSchema: z.object({
        repositoryName: z.string().describe("Target repository name"),
        frequency: z.enum(["nightly", "weekly", "webhook"]).describe("Scan frequency"),
        hour: z.number().min(1).max(12).describe("Hour (1 to 12)"),
        minute: z.number().min(0).max(59).describe("Minute (0 to 59)"),
        amPm: z.enum(["AM", "PM"]).describe("AM or PM"),
        dayOfWeek: z.string().optional().describe("Day of week if weekly (e.g. Sunday)"),
      }),
      execute: async ({ repositoryName, frequency, hour, minute, amPm, dayOfWeek }) => {
        const toolId = `tool-sched-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Schedule Configurator",
            status: "calling",
            icon: "file-code",
            summary: `Setting schedule for ${repositoryName}...`,
          },
        });

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
          });

          if (!repo) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Schedule Configurator",
                status: "error",
                icon: "file-code",
                summary: `Repository "${repositoryName}" not found.`,
              },
            });
            return {
              status: "error",
              tool: "Schedule Configurator",
              error: `Repository "${repositoryName}" not found.`,
              canRetry: true,
            };
          }

          await prisma.repository.update({
            where: { id: repo.id },
            data: {
              scanFrequency: frequency,
              scanHour: hour,
              scanMinute: minute,
              scanAmPm: amPm,
              scanDayOfWeek: dayOfWeek || repo.scanDayOfWeek,
              scanEnabled: true,
            },
          });

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Schedule Configurator",
              status: "completed",
              icon: "file-code",
              summary: `Schedule saved: ${frequency.toUpperCase()} at ${hour}:${String(minute).padStart(2, "0")} ${amPm}.`,
            },
          });

          return {
            status: "success",
            repository: repo.fullName,
            schedule: `${frequency} at ${hour}:${String(minute).padStart(2, "0")} ${amPm}`,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Failed to update schedule";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Schedule Configurator",
              status: "error",
              icon: "file-code",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Schedule Configurator",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    get_staged_diffs: tool({
      description:
        "Retrieves pending deprecation findings, proposed modernization code diffs, and staged PR files for a repository.",
      inputSchema: z.object({
        repositoryName: z.string().describe("Target repository name"),
      }),
      execute: async ({ repositoryName }) => {
        const toolId = `tool-diffs-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Staged Diffs Inspector",
            status: "calling",
            icon: "git-pull-request",
            summary: `Retrieving staged findings for ${repositoryName}...`,
          },
        });

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
            include: {
              findings: {
                where: { status: "PENDING" },
                take: 20,
              },
            },
          });

          if (!repo) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Staged Diffs Inspector",
                status: "error",
                icon: "git-pull-request",
                summary: `Repository "${repositoryName}" not found.`,
              },
            });
            return {
              status: "error",
              tool: "Staged Diffs Inspector",
              error: `Repository "${repositoryName}" not found.`,
              canRetry: true,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Staged Diffs Inspector",
              status: "completed",
              icon: "git-pull-request",
              summary: `Found ${repo.findings.length} staged modernization items.`,
            },
          });

          return {
            status: "success",
            repository: repo.fullName,
            stagedCount: repo.findings.length,
            findings: repo.findings.map((f) => ({
              id: f.id,
              filePath: f.filePath,
              lineNumber: f.lineNumber,
              symbolName: f.symbolName,
              deprecatedInVersion: f.deprecatedInVersion,
              replacementSymbol: f.replacementSymbol,
              originalCode: f.originalCode,
              proposedCode: f.proposedCode,
            })),
          };
        } catch (err: any) {
          const errMsg = err?.message || "Failed to retrieve staged diffs";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Staged Diffs Inspector",
              status: "error",
              icon: "git-pull-request",
              summary: `Failed: ${errMsg}`,
            },
          });

          return {
            status: "error",
            tool: "Staged Diffs Inspector",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    run_codebase_doctor: tool({
      description:
        "Audits repository health, builds live 3D architecture nodes and edges, calculates health score, and flags outdated dependencies.",
      inputSchema: z.object({
        repositoryName: z.string().describe("Target repository name"),
      }),
      execute: async ({ repositoryName }) => {
        const toolId = `tool-doctor-${Date.now()}`;
        const initialTab: SubAgentResultTab = {
          id: "tab-codebase-architecture",
          title: "Codebase Architecture",
          type: "codebase_doctor",
          icon: "network",
          summary: `Diagnosing codebase architecture for ${repositoryName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: "Codebase Doctor",
          status: "calling",
          icon: "file-code",
          summary: `Diagnosing codebase architecture for ${repositoryName}...`,
        };

        const streamer = makeTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
            include: {
              user: {
                select: { githubAccessToken: true },
              },
            },
          });

          if (!repo) {
            streamer.finalize({
              ...initialTab,
              status: "completed",
              markdown: `### Codebase Architecture Audit\n\n> ⚠️ Repository **"${repositoryName}"** was not found in your connected repositories.`,
            });
            return {
              status: "error",
              tool: "Codebase Doctor",
              error: `Repository "${repositoryName}" not found.`,
              canRetry: true,
            };
          }

          const result = await runCodebaseDoctor({
            repositoryId: repo.id,
            repoName: repo.name,
            fullName: repo.fullName,
            language: repo.language || "TypeScript",
            defaultBranch: repo.defaultBranch || "main",
            githubAccessToken: repo.user?.githubAccessToken,
          });

          // Save updated health score to repository
          await prisma.repository.update({
            where: { id: repo.id },
            data: {
              healthScore: result.healthScore,
              architectureGraph: {
                nodes: result.nodes,
                edges: result.edges,
              } as any,
              fileTree: result.fileTree as any,
            },
          });

          const markdownReport = [
            `### Codebase Architecture & Topology`,
            `**Target Repository**: \`${repo.fullName}\` • **Health Score**: **${result.healthScore}%**`,
            ``,
            `#### 1. System Diagnostics`,
            result.diagnosticSummary || `Initial structural audit completed with ${result.nodes.length} architecture nodes mapped.`,
            ``,
            `#### 2. Topology & Component Breakdown`,
            `| Metric | Count | Assessment |`,
            `| :--- | :--- | :--- |`,
            `| **Mapped Architecture Nodes** | ${result.nodes.length} | Active modules & components |`,
            `| **Dependency Edges** | ${result.edges.length} | Inter-module import/export calls |`,
            `| **Overall Health Index** | ${result.healthScore}% | ${result.healthScore >= 80 ? "Healthy" : result.healthScore >= 60 ? "Requires Modernization" : "Critical Refactor"} |`,
            ``,
            `#### 3. Recommended Architectural Next Steps`,
            `- Isolate legacy runtime dependencies and align with target Next.js 16 / React 19 standards.`,
            `- Verify call-graph blast radii before merging automated modernization recipes.`,
          ].join("\n");

          streamer.finalize({
            ...initialTab,
            status: "completed",
            summary: `Architecture verified: ${result.healthScore}% Health Score. ${result.nodes.length} nodes mapped.`,
            markdown: markdownReport,
          });

          return {
            status: "success",
            repository: repo.fullName,
            healthScore: result.healthScore,
            diagnosticSummary: result.diagnosticSummary,
            totalNodes: result.nodes.length,
            totalEdges: result.edges.length,
          };
        } catch (err: any) {
          const errMsg = err?.message || "Codebase Doctor diagnostic failed";
          streamer.finalize({
            ...initialTab,
            status: "completed",
            markdown: `### Codebase Architecture Audit\n\n> ⚠️ Diagnostic failed: ${errMsg}`,
          });

          return {
            status: "error",
            tool: "Codebase Doctor",
            error: errMsg,
            canRetry: true,
          };
        }
      },
    }),

    run_custom_subagent: tool({
      description:
        "Spawns an on-demand specialized Codebase Archaeologist Sub-Agent for deep technical exploration or custom migration questions.",
      inputSchema: z.object({
        repoName: z.string().describe("Target repository name"),
        topic: z.string().describe("Investigation topic"),
        query: z.string().describe("Detailed inquiry"),
      }),
      execute: async ({ repoName, topic, query }) => {
        const toolId = `tool-custom-${Date.now()}`;
        const tabId = `tab-custom-${Date.now()}`;
        const initialTab: SubAgentResultTab = {
          id: tabId,
          title: topic.slice(0, 24),
          type: "custom",
          icon: "compass",
          summary: `Investigating ${topic}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: topic.slice(0, 20),
          status: "calling",
          icon: "compass",
          summary: `Investigating ${topic}...`,
        };

        const streamer = makeTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const tab = await runCustomArchaeologistSubAgent({
            repoName,
            topic,
            query,
            onChunk: streamer.onChunk,
          });

          streamer.finalize({
            ...tab,
            id: tabId,
          });

          return {
            status: "success",
            repoName,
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
