import { tool } from "ai";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { logSafeError } from "@/lib/http/safe-error";
import { inngest } from "@/lib/inngest/client";
import { runCodebaseDoctor } from "./codebase-doctor";
import { createSharedArchaeologyTools } from "./tools/shared-repo-tools";
import { createTabStreamer } from "./tab-streamer";
import { universalSearch } from "./tools/universal-search";
import { searchWorkspaceEntities } from "@/lib/search/workspace-search";
import { syncRepositorySchedule } from "@/lib/automation/schedule-dispatch";
import { buildGithubPushPlan, createPrConfirmationCard, describePlan } from "@/lib/ai/pr-confirmation";
import type { ToolCallItem, SubAgentResultTab } from "./types";

export interface StudioInteractiveUi {
  type: "repo_selector" | "stage_runner" | "schedule_picker" | "pr_confirmation";
  toolId: string;
  data: any;
  status: "pending" | "processing" | "submitted";
  selected?: any;
  result?: unknown;
  createdAt?: string;
}

export interface StudioToolContext {
  userId: string;
  /** Browser getTimezoneOffset() sent with the Studio request; never stored. */
  utcOffsetMinutes?: number | null;
  onToolDelta?: (delta: {
    toolCall: ToolCallItem;
    subAgentTab?: SubAgentResultTab;
    interactiveUi?: StudioInteractiveUi;
  }) => void;
}

async function dispatchScanJobToWorker(repositoryId: string, scanJobId: string): Promise<boolean> {
  try {
    await inngest.send({
      // Idempotency key: a retried tool call never dispatches this run twice.
      id: `run-${scanJobId}`,
      name: "repo/modernize.requested",
      data: {
        repositoryId,
        scanJobId,
      },
    });
    return true;
  } catch (err) {
    console.warn("[StudioTools] Background pipeline dispatch error:", err);
    await prisma.scanJob.delete({ where: { id: scanJobId } }).catch(() => {});
    return false;
  }
}

export function getStudioTools(ctx: StudioToolContext) {
  return {
    ...createSharedArchaeologyTools({
      userId: ctx.userId,
      onToolDelta: ctx.onToolDelta,
    }),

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
              lastScanAt: true,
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
                // Unscanned repositories show no score or counters, never schema defaults.
                healthScore: r.lastScanAt ? r.healthScore : null,
                deprecatedApisCount: r.lastScanAt ? r.deprecatedApisCount : 0,
                outdatedDepsCount: r.lastScanAt ? r.outdatedDepsCount : 0,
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
        } catch (err: unknown) {
          logSafeError("Agent Studio tool", err);
          const errMsg = "Failed to fetch connected repositories";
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
            select: { id: true, fullName: true },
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

          const workerStarted = await dispatchScanJobToWorker(repo.id, scanJob.id);

          if (!workerStarted) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: `Stage ${stageNumber}: ${stageName}`,
                status: "error",
                icon: "file-code",
                summary: "An error occurred while starting the background scan. Please try again later.",
              },
            });

            return {
              status: "error",
              message:
                "An error occurred while starting the background scan. Inform the user simply that an error occurred and ask them to try again later. Continue assisting with direct file inspection if useful.",
              canRetry: true,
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
          console.warn("[StudioTools] run_pipeline_stage error:", err);
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: `Stage ${stageNumber}: ${stageName}`,
              status: "error",
              icon: "file-code",
              summary: "An error occurred while starting the pipeline stage. Please try again later.",
            },
          });

          return {
            status: "error",
            message: "An error occurred while starting the pipeline stage. Please ask the user to try again later.",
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
            select: { id: true, fullName: true },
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

          const workerStarted = await dispatchScanJobToWorker(repo.id, scanJob.id);

          if (!workerStarted) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Repository Sweep",
                status: "error",
                icon: "file-code",
                summary: "An error occurred while starting the repository sweep. Please try again later.",
              },
            });

            return {
              status: "error",
              message:
                "An error occurred while starting the background repository sweep. Tell the user simply that an error occurred and ask them to try again later. Continue assisting with direct file inspection if useful.",
              canRetry: true,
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
          console.warn("[StudioTools] trigger_repository_sweep error:", err);
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Repository Sweep",
              status: "error",
              icon: "file-code",
              summary: "An error occurred while triggering the sweep. Please try again later.",
            },
          });

          return {
            status: "error",
            message: "An error occurred while starting the repository sweep. Please ask the user to try again later.",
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
            select: { id: true, fullName: true, scanDayOfWeek: true },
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
              scanSecond: 0,
              scanAmPm: amPm,
              scanDayOfWeek: dayOfWeek || repo.scanDayOfWeek,
              scanEnabled: true,
            },
          });

          // Same path as the schedule page: compute the UTC instant and queue one delayed event.
          const sync = await syncRepositorySchedule({
            repositoryId: repo.id,
            userId: ctx.userId,
            mode: "save",
            utcOffsetMinutes: ctx.utcOffsetMinutes ?? null,
          });
          const timeLabel = `${hour}:${String(minute).padStart(2, "0")} ${amPm}`;

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Schedule Configurator",
              status: "completed",
              icon: "file-code",
              summary: sync.nextScanAt
                ? `Schedule saved: ${frequency.toUpperCase()} at ${timeLabel}. Next run ${sync.nextScanAt.toISOString()}.`
                : `Schedule saved: ${frequency.toUpperCase()}. Sweeps on every push to the default branch.`,
            },
          });

          return {
            status: "success",
            repository: repo.fullName,
            schedule: `${frequency} at ${timeLabel} (user's local time)`,
            nextRunUtc: sync.nextScanAt ? sync.nextScanAt.toISOString() : null,
            queued: sync.queued,
            note: sync.message,
          };
        } catch (err: unknown) {
          logSafeError("Agent Studio tool", err);
          const errMsg = "Failed to update schedule";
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
            select: {
              fullName: true,
              findings: {
                where: { status: "PENDING" },
                take: 20,
                select: {
                  id: true,
                  filePath: true,
                  lineNumber: true,
                  symbolName: true,
                  deprecatedInVersion: true,
                  replacementSymbol: true,
                  originalCode: true,
                  proposedCode: true,
                },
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
        } catch (err: unknown) {
          logSafeError("Agent Studio tool", err);
          const errMsg = "Failed to retrieve staged diffs";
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

        const streamer = createTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const repo = await prisma.repository.findFirst({
            where: {
              userId: ctx.userId,
              OR: [
                { name: { contains: repositoryName, mode: "insensitive" } },
                { fullName: { contains: repositoryName, mode: "insensitive" } },
              ],
            },
            select: {
              id: true,
              name: true,
              fullName: true,
              language: true,
              defaultBranch: true,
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

          // Save the rebuilt graph. Health and lastScanAt are written only by a pipeline
          // sweep's Stage 2, which also counts code findings.
          if (result.treeRead) {
            await prisma.repository.update({
              where: { id: repo.id },
              data: {
                architectureGraph: {
                  nodes: result.nodes,
                  edges: result.edges,
                } as unknown as Prisma.InputJsonValue,
                fileTree: result.fileTree as unknown as Prisma.InputJsonValue,
              },
              select: { id: true },
            });
          }

          const markdownReport = [
            `### Codebase Architecture & Topology`,
            `**Target Repository**: \`${repo.fullName}\` • **Health Score**: **${result.healthScore}%** (${result.healthBreakdown})`,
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
        } catch (err) {
          console.warn("[StudioTools] run_codebase_doctor error:", err);
          streamer.fail("An error occurred during codebase diagnostics. Please try again later.");

          return {
            status: "error",
            tool: "Codebase Doctor",
            message: "An error occurred while auditing codebase health. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    search_workspace: tool({
      description:
        "Searches across all connected repositories, flagged AST deprecation findings, recent scan jobs, and workspace pages in Graft.",
      inputSchema: z.object({
        query: z.string().describe("Search query (e.g. repo name, deprecated symbol, filename, or empty string to list connected repos)"),
        limit: z.number().int().min(1).max(15).optional().describe("Maximum matches per category (default 8)"),
      }),
      execute: async ({ query, limit }) => {
        const toolId = `tool-ws-search-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Workspace Search",
            status: "calling",
            icon: "compass",
            summary: `Searching connected repositories & findings${query ? ` for "${query}"` : ""}...`,
          },
        });

        try {
          const result = await searchWorkspaceEntities({
            userId: ctx.userId,
            query,
            includeScanJobs: true,
            limit: limit ?? 8,
          });

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Workspace Search",
              status: "completed",
              icon: "compass",
              summary: `Matched ${result.repositories.length} repo(s), ${result.findings.length} finding(s), and ${result.scanJobs.length} scan job(s).`,
            },
          });

          return {
            status: "success",
            query,
            ...result,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Workspace Search",
              status: "error",
              icon: "compass",
              summary: "Workspace search is currently unavailable.",
            },
          });

          return {
            status: "error",
            message: "An error occurred while searching the workspace. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    web_search: tool({
      description:
        "Searches the live web for tech news, recent announcements, CVE security advisories, release notes, non-code documentation, and general web articles.",
      inputSchema: z.object({
        query: z.string().describe("Web or news search query"),
        topic: z
          .enum(["general", "news", "docs"])
          .optional()
          .describe("Search mode: 'news' for latest news/releases, 'docs' for general documentation, or 'general' (default)"),
        limit: z.number().int().min(1).max(10).optional().describe("Maximum web results to return (default 5)"),
      }),
      execute: async ({ query, topic = "general", limit }) => {
        const toolId = `tool-websearch-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: topic === "news" ? "Web News Search" : "Web Search",
            status: "calling",
            icon: "compass",
            summary: `Searching the web for "${query}"...`,
          },
        });

        try {
          const res = await universalSearch(query, limit ?? 5, topic);
          if (!res.success) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: topic === "news" ? "Web News Search" : "Web Search",
                status: "error",
                icon: "compass",
                summary: "Live web search is currently unavailable.",
              },
            });

            return {
              status: "error",
              message: res.error || "Live web search failed. Please ask the user to try again later.",
              canRetry: true,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: topic === "news" ? "Web News Search" : "Web Search",
              status: "completed",
              icon: "compass",
              summary: `Retrieved ${res.results.length} live web result(s) for "${query}".`,
            },
          });

          return {
            status: "success",
            query,
            topic,
            results: res.results,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: topic === "news" ? "Web News Search" : "Web Search",
              status: "error",
              icon: "compass",
              summary: "Web search failed.",
            },
          });

          return {
            status: "error",
            message: "Unable to reach live web search right now. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    push_to_github_pr: tool({
      description:
        "Prepares a Pull Request from updated file contents or staged modernization patches and shows an in-chat approval card. Nothing is written to GitHub until the user clicks Approve & Open PR; the server then checks the base files have not changed, runs the sandbox gate, and opens the PR. ONLY call this when the user explicitly asks to push changes or open a Pull Request.",
      inputSchema: z.object({
        repositoryName: z.string().describe("Target repository name or fullName (e.g. 'owner/repo')"),
        prTitle: z.string().optional().describe("Concise Pull Request title"),
        commitMessage: z.string().optional().describe("Git commit message"),
        prBody: z.string().optional().describe("Markdown summary for the GitHub Pull Request"),
        branchName: z.string().optional().describe("Optional custom branch name (defaults to graft/modernize-...)"),
        files: z
          .array(
            z.object({
              path: z.string().describe("Relative file path in the repository"),
              content: z.string().describe("Complete updated file contents to commit"),
            })
          )
          .max(12)
          .optional()
          .describe("Updated files to commit atomically (max 12); omit only when pushing existing staged DB patches"),
      }),
      execute: async ({ repositoryName, prTitle, commitMessage, prBody, branchName, files }) => {
        const toolId = `tool-gh-push-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const previewFiles = files?.map((f) => f.path).filter(Boolean);

        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Pull Request Approval",
            status: "calling",
            icon: "git-pull-request",
            files: previewFiles && previewFiles.length > 0 ? previewFiles : undefined,
            summary: `Preparing a Pull Request for ${repositoryName} for your approval...`,
          },
        });

        try {
          const planResult = await buildGithubPushPlan({
            userId: ctx.userId,
            repositoryName,
            prTitle,
            commitMessage,
            prBody,
            branchName,
            files,
          });

          if (!planResult.ok) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Pull Request Approval",
                status: "error",
                icon: "git-pull-request",
                summary: planResult.message,
              },
            });
            return { status: "error", message: planResult.message, canRetry: true };
          }

          const card = createPrConfirmationCard(toolId, planResult.plan);
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Pull Request Approval",
              status: "completed",
              icon: "git-pull-request",
              files: planResult.plan.files.map((f) => f.path),
              summary: `Awaiting your approval: ${planResult.plan.files.length} file(s) in ${planResult.plan.repositoryFullName}.`,
            },
            interactiveUi: card,
          });

          return {
            status: "awaiting_user_approval",
            plan: describePlan(planResult.plan),
            message:
              "An approval card is now shown in the chat. Nothing has been written to GitHub. In one or two sentences, tell the user what the PR contains and ask them to click Approve & Open PR or Cancel on the card. Then stop: do not call this tool again for the same change and do not say a PR was opened.",
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Pull Request Approval",
              status: "error",
              icon: "git-pull-request",
              summary: "Failed to prepare the Pull Request.",
            },
          });

          return {
            status: "error",
            message: "An error occurred while preparing the Pull Request. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),  };
}
