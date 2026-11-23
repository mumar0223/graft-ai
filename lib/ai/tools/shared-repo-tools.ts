import { tool } from "ai";
import { z } from "zod";
import { logSafeError } from "@/lib/http/safe-error";
import { createTabStreamer, normalizeInspectedFiles, type TabDeltaEmitter } from "../tab-streamer";
import type { SubAgentResultTab, ToolCallItem } from "../types";
import { runAstDeprecationSubAgent } from "../subagents/ast-deprecation";
import { runDependencyTracerSubAgent } from "../subagents/dependency-tracer";
import { runMigrationSynthesizerSubAgent } from "../subagents/migration-synthesizer";
import { runCustomArchaeologistSubAgent } from "../subagents/custom-subagent";
import { universalSearch } from "./universal-search";
import { analyzeRepositorySecuritySnapshot } from "@/lib/security/vulnerability-advisor";
import { buildSecurityFixPlan, createPrConfirmationCard, describePlan } from "@/lib/ai/pr-confirmation";
import { runIsolatedSandboxCheck } from "@/lib/sandbox/e2b-verifier";
import {
  buildSubAgentGroundedContext,
  fetchRealRepoFilesBatch,
  listRepoFiles,
  resolveRepoContext,
  resolveRepoPath,
  searchRealRepoCode,
} from "@/lib/github/repo-file-tools";

export interface SharedRepoToolContext extends TabDeltaEmitter {
  userId: string;
  repositoryId?: string;
  defaultRepoName?: string;
}

/**
 * Shared real-file exploration and grounded sub-agent tools reused identically
 * across both Sidebar Archaeologist and Agent Studio.
 */
export function createSharedArchaeologyTools(ctx: SharedRepoToolContext) {
  const resolveTargetRepo = (repoName?: string) =>
    resolveRepoContext({
      userId: ctx.userId,
      repositoryId: repoName ? undefined : ctx.repositoryId,
      repoName: repoName || ctx.defaultRepoName,
    });

  return {
    list_repo_files: tool({
      description:
        "Lists verified file paths in the connected repository tree. Use this first to discover exact file paths before inspecting files or spawning sub-agents.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Optional repository name or fullName"),
        directory: z.string().optional().describe("Optional folder prefix filter (e.g. 'lib', 'app/api')"),
        pattern: z.string().optional().describe("Optional keyword or filename filter (e.g. 'ai', 'route', 'package.json')"),
        limit: z.number().int().min(10).max(250).optional().describe("Maximum files to return (default 120)"),
      }),
      execute: async ({ repoName, directory, pattern, limit }) => {
        const toolId = `tool-list-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "List Repo Files",
            status: "calling",
            icon: "file-code",
            summary: `Listing repository files${directory ? ` in ${directory}` : ""}...`,
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          if (!resolved) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "List Repo Files",
                status: "error",
                icon: "file-code",
                summary: "Connected repository could not be resolved.",
              },
            });
            return {
              status: "error",
              message: "Connected repository could not be found.",
            };
          }

          const listed = listRepoFiles(resolved, { directory, pattern, limit });
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "List Repo Files",
              status: "completed",
              icon: "file-code",
              summary: `Found ${listed.matchedCount} matching files in ${listed.repoFullName}.`,
            },
          });

          return {
            status: "success",
            ...listed,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "List Repo Files",
              status: "error",
              icon: "file-code",
              summary: "Failed to list repository files.",
            },
          });
          return {
            status: "error",
            message: "Unable to list repository files right now. Please try again later.",
          };
        }
      },
    }),

    search_code: tool({
      description:
        "Searches real source files, filenames, symbols, and recorded AST findings in the repository for a query string.",
      inputSchema: z.object({
        query: z.string().describe("Symbol, package, import, or text query to search for (e.g. 'generateText', 'openai', 'prisma')"),
        pathPrefix: z.string().optional().describe("Optional folder prefix to restrict search scope"),
        repoName: z.string().optional().describe("Optional repository name or fullName"),
      }),
      execute: async ({ query, pathPrefix, repoName }) => {
        const toolId = `tool-search-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Search Code",
            status: "calling",
            icon: "compass",
            summary: `Searching codebase for "${query}"...`,
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          if (!resolved) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Search Code",
                status: "error",
                icon: "compass",
                summary: "Connected repository could not be resolved.",
              },
            });
            return {
              status: "error",
              message: "Connected repository could not be found.",
            };
          }

          const searchResult = await searchRealRepoCode(resolved, { query, pathPrefix });

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Search Code",
              status: "completed",
              icon: "compass",
              files: searchResult.inspectedFiles,
              summary: `Matched "${query}" across ${searchResult.codeMatches.length} file(s).`,
            },
          });

          return {
            status: "success",
            ...searchResult,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Search Code",
              status: "error",
              icon: "compass",
              summary: `Search failed for "${query}".`,
            },
          });
          return {
            status: "error",
            message: "Unable to search repository code right now. Please try again later.",
          };
        }
      },
    }),

    read_repo_file: tool({
      description:
        "Reads real file contents from GitHub with Antigravity-style smart chunking. Pass either a single `path`, multiple `paths` to inspect in parallel, or `ranges` for targeted line ranges. Files over 450 lines return lines 1-250 plus an extracted symbol outline; pass startLine/endLine (max 350 lines/call) to read specific sections.",
      inputSchema: z.object({
        path: z.string().optional().describe("Single file path to read (e.g. 'lib/ai-models.ts')"),
        paths: z.array(z.string()).optional().describe("Array of multiple file paths to read in parallel"),
        ranges: z
          .array(
            z.object({
              path: z.string(),
              startLine: z.number().int().min(1).optional(),
              endLine: z.number().int().min(1).optional(),
            })
          )
          .optional()
          .describe("Batch of files with optional startLine/endLine windows"),
        startLine: z.number().int().min(1).optional().describe("1-based start line for a single/shared read"),
        endLine: z.number().int().min(1).optional().describe("1-based end line (max 350 lines per call)"),
        repoName: z.string().optional().describe("Optional repository name or fullName"),
      }),
      execute: async ({ path, paths, ranges, startLine, endLine, repoName }) => {
        const toolId = `tool-read-${Date.now()}`;
        const requests: Array<{ path: string; startLine?: number; endLine?: number }> = [];

        if (Array.isArray(ranges) && ranges.length > 0) {
          requests.push(...ranges);
        }
        if (Array.isArray(paths) && paths.length > 0) {
          for (const p of paths) {
            requests.push({ path: p, startLine, endLine });
          }
        }
        if (path && path.trim()) {
          requests.push({ path, startLine, endLine });
        }

        if (requests.length === 0) {
          return {
            status: "error",
            message: "Provide `path`, `paths`, or `ranges` to read repository files.",
          };
        }

        const initialFiles = normalizeInspectedFiles(requests.map((r) => r.path));
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Read Repo Files",
            status: "calling",
            icon: "file-code",
            files: initialFiles,
            summary:
              initialFiles.length === 1
                ? `Reading ${initialFiles[0]}...`
                : `Reading ${initialFiles.length} files in parallel...`,
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          if (!resolved) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Read Repo Files",
                status: "error",
                icon: "file-code",
                summary: "Connected repository could not be resolved.",
              },
            });
            return {
              status: "error",
              message: "Connected repository could not be found.",
            };
          }

          const preResolvedPaths = normalizeInspectedFiles(
            requests.map((r) => resolveRepoPath(resolved.allPaths, r.path))
          );

          if (preResolvedPaths.length > 0) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Read Repo Files",
                status: "calling",
                icon: "file-code",
                files: preResolvedPaths,
                summary:
                  preResolvedPaths.length === 1
                    ? `Reading ${preResolvedPaths[0]}...`
                    : `Reading ${preResolvedPaths.length} files in parallel...`,
              },
            });
          }

          const batch = await fetchRealRepoFilesBatch(resolved, requests);
          const successCount = batch.files.filter((f) => f.ok).length;

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Read Repo Files",
              status: "completed",
              icon: "file-code",
              files: batch.inspectedFiles,
              summary:
                batch.inspectedFiles.length === 1
                  ? `Read ${batch.inspectedFiles[0]}${batch.files[0]?.totalLines ? ` (${batch.files[0].startLine}-${batch.files[0].endLine}/${batch.files[0].totalLines} lines)` : ""}`
                  : `Read ${successCount}/${batch.files.length} files in parallel (${batch.inspectedFiles.slice(0, 3).join(", ")}${batch.inspectedFiles.length > 3 ? "..." : ""})`,
            },
          });

          return {
            status: "success",
            repoFullName: batch.repoFullName,
            defaultBranch: batch.defaultBranch,
            files: batch.files,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Read Repo Files",
              status: "error",
              icon: "file-code",
              files: initialFiles,
              summary: "Failed to read repository files.",
            },
          });
          return {
            status: "error",
            message: "Unable to retrieve repository files right now. Please try again later.",
          };
        }
      },
    }),

    run_ast_deprecation_subagent: tool({
      description:
        "Spawns the Specialized AST Deprecation Auditor Sub-Agent backed by real repository source files and findings.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Target repository name or fullName"),
        targetFiles: z.array(z.string()).optional().describe("Specific files to audit in parallel"),
        focusPackage: z.string().optional().describe("Framework or package focus"),
      }),
      execute: async ({ repoName, targetFiles, focusPackage }) => {
        const targetName = repoName || ctx.defaultRepoName || "connected repository";
        const repoClean = targetName.split("/").pop()?.replace(/[^a-zA-Z0-9_.-]/g, "") || "repo";
        const toolId = `tool-ast-${repoClean}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const tabId = `tab-ast-${repoClean}-${toolId}`;
        const tabTitle = targetName !== "connected repository" && targetName !== "repo"
          ? `AST: ${repoClean.slice(0, 16)}`
          : "AST Deprecations";
        const initialFiles = normalizeInspectedFiles(targetFiles ?? []);

        const initialTab: SubAgentResultTab = {
          id: tabId,
          title: tabTitle,
          type: "ast_deprecation",
          icon: "file-code",
          summary: `Auditing AST syntax trees for ${targetName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: `AST Audit: ${repoClean.slice(0, 16)}`,
          status: "calling",
          icon: "file-code",
          files: initialFiles.length > 0 ? initialFiles : undefined,
          summary: `Auditing AST syntax trees for ${targetName}...`,
        };

        const streamer = createTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const resolved = await resolveTargetRepo(repoName);
          const grounded = resolved
            ? await buildSubAgentGroundedContext(resolved, {
                candidatePaths: targetFiles,
                queryHint: `${focusPackage || ""} ${targetFiles?.join(" ") || ""}`,
              })
            : null;

          if (grounded && grounded.inspectedFiles.length > 0) {
            streamer.setFiles(grounded.inspectedFiles);
          }

          const tab = await runAstDeprecationSubAgent({
            tabId,
            tabTitle,
            repoName: grounded?.repoFullName || targetName,
            targetFiles,
            focusPackage,
            groundedContext: grounded?.formattedContext,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab, grounded?.inspectedFiles);

          return {
            status: "success",
            repoName: grounded?.repoFullName || targetName,
            inspectedFiles: grounded?.inspectedFiles || initialFiles,
            summary: tab.summary,
          };
        } catch {
          streamer.fail("An error occurred while running the AST audit. Please try again later.");
          return {
            status: "error",
            message: "An error occurred while running the AST deprecation scan. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    run_dependency_tracer_subagent: tool({
      description:
        "Spawns the Specialized Dependency Tracer & Blast Radius Sub-Agent backed by verified repository edges and source imports.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Target repository name or fullName"),
        entryFile: z.string().optional().describe("Entry file or module path to trace"),
        depth: z.number().optional().describe("Traversal depth (1-5)"),
      }),
      execute: async ({ repoName, entryFile, depth }) => {
        const targetName = repoName || ctx.defaultRepoName || "connected repository";
        const repoClean = targetName.split("/").pop()?.replace(/[^a-zA-Z0-9_.-]/g, "") || "repo";
        const toolId = `tool-dep-${repoClean}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const tabId = `tab-dep-${repoClean}-${toolId}`;
        const tabTitle = targetName !== "connected repository" && targetName !== "repo"
          ? `Deps: ${repoClean.slice(0, 16)}`
          : "Dependency Blast Radius";
        const initialFiles = normalizeInspectedFiles([entryFile]);

        const initialTab: SubAgentResultTab = {
          id: tabId,
          title: tabTitle,
          type: "dependency_tracer",
          icon: "network",
          summary: `Tracing dependency blast radius for ${entryFile || targetName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: `Dependency Tracer: ${repoClean.slice(0, 16)}`,
          status: "calling",
          icon: "network",
          files: initialFiles.length > 0 ? initialFiles : undefined,
          summary: `Tracing dependency blast radius for ${entryFile || targetName}...`,
        };

        const streamer = createTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const resolved = await resolveTargetRepo(repoName);
          const grounded = resolved
            ? await buildSubAgentGroundedContext(resolved, {
                candidatePaths: entryFile ? [entryFile] : [],
                queryHint: entryFile || "route service client prisma",
              })
            : null;

          if (grounded && grounded.inspectedFiles.length > 0) {
            streamer.setFiles(grounded.inspectedFiles);
          }

          const tab = await runDependencyTracerSubAgent({
            tabId,
            tabTitle,
            repoName: grounded?.repoFullName || targetName,
            entryFile,
            depth,
            groundedContext: grounded?.formattedContext,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab, grounded?.inspectedFiles);

          return {
            status: "success",
            repoName: grounded?.repoFullName || targetName,
            inspectedFiles: grounded?.inspectedFiles || initialFiles,
            summary: tab.summary,
          };
        } catch {
          streamer.fail("An error occurred while tracing dependencies. Please try again later.");
          return {
            status: "error",
            message: "An error occurred while tracing dependency blast radius. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    run_migration_synthesizer_subagent: tool({
      description:
        "Spawns the Specialized Migration Synthesizer Sub-Agent backed by real source files and verified dependencies.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Target repository name or fullName"),
        targetFramework: z.string().optional().describe("Target package or framework upgrade"),
        filesToMigrate: z.array(z.string()).optional().describe("Specific files requiring modernization diffs"),
      }),
      execute: async ({ repoName, targetFramework, filesToMigrate }) => {
        const targetName = repoName || ctx.defaultRepoName || "connected repository";
        const repoClean = targetName.split("/").pop()?.replace(/[^a-zA-Z0-9_.-]/g, "") || "repo";
        const toolId = `tool-mig-${repoClean}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const tabId = `tab-migr-${repoClean}-${toolId}`;
        const tabTitle = targetName !== "connected repository" && targetName !== "repo"
          ? `PR: ${repoClean.slice(0, 16)}`
          : "Migration Studio PR";
        const initialFiles = normalizeInspectedFiles(filesToMigrate ?? []);

        const initialTab: SubAgentResultTab = {
          id: tabId,
          title: tabTitle,
          type: "migration_synth",
          icon: "git-pull-request",
          summary: `Synthesizing migration diffs for ${targetName}...`,
          markdown: "",
          status: "calling",
        };
        const initialToolCall: ToolCallItem = {
          id: toolId,
          toolName: `Migration Synth: ${repoClean.slice(0, 16)}`,
          status: "calling",
          icon: "git-pull-request",
          files: initialFiles.length > 0 ? initialFiles : undefined,
          summary: `Synthesizing migration diffs for ${targetName}...`,
        };

        const streamer = createTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const resolved = await resolveTargetRepo(repoName);
          const grounded = resolved
            ? await buildSubAgentGroundedContext(resolved, {
                candidatePaths: filesToMigrate,
                queryHint: `${targetFramework || ""} ${filesToMigrate?.join(" ") || ""}`,
              })
            : null;

          if (grounded && grounded.inspectedFiles.length > 0) {
            streamer.setFiles(grounded.inspectedFiles);
          }

          const tab = await runMigrationSynthesizerSubAgent({
            tabId,
            tabTitle,
            repoName: grounded?.repoFullName || targetName,
            targetFramework,
            filesToMigrate,
            groundedContext: grounded?.formattedContext,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(tab, grounded?.inspectedFiles);

          return {
            status: "success",
            repoName: grounded?.repoFullName || targetName,
            inspectedFiles: grounded?.inspectedFiles || initialFiles,
            summary: tab.summary,
          };
        } catch {
          streamer.fail("An error occurred while synthesizing migration recipes. Please try again later.");
          return {
            status: "error",
            message: "An error occurred while generating migration diffs. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    run_custom_subagent: tool({
      description:
        "Spawns an on-demand Custom Codebase Archaeologist Sub-Agent grounded in real repository files for deep domain audits.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Target repository name or fullName"),
        topic: z.string().describe("Focused investigation topic (max 24 chars ideal)"),
        query: z.string().describe("Specific technical inquiry or audit objective"),
        targetFiles: z.array(z.string()).optional().describe("Optional verified file paths to inspect"),
      }),
      execute: async ({ repoName, topic, query, targetFiles }) => {
        const targetName = repoName || ctx.defaultRepoName || "connected repository";
        const repoClean = targetName.split("/").pop()?.replace(/[^a-zA-Z0-9_.-]/g, "") || "repo";
        const toolId = `tool-custom-${repoClean}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const tabId = `tab-custom-${repoClean}-${toolId}`;
        const tabTitle = `${topic.slice(0, 14)}: ${repoClean.slice(0, 10)}`;
        const initialFiles = normalizeInspectedFiles(targetFiles ?? []);

        const initialTab: SubAgentResultTab = {
          id: tabId,
          title: tabTitle,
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
          files: initialFiles.length > 0 ? initialFiles : undefined,
          summary: `Investigating ${topic}...`,
        };

        const streamer = createTabStreamer(ctx, initialTab, initialToolCall);

        try {
          const resolved = await resolveTargetRepo(repoName);
          const grounded = resolved
            ? await buildSubAgentGroundedContext(resolved, {
                candidatePaths: targetFiles,
                queryHint: `${topic} ${query}`,
              })
            : null;

          if (grounded && grounded.inspectedFiles.length > 0) {
            streamer.setFiles(grounded.inspectedFiles);
          }

          const tab = await runCustomArchaeologistSubAgent({
            tabId,
            tabTitle,
            repoName: grounded?.repoFullName || targetName,
            topic,
            query,
            groundedContext: grounded?.formattedContext,
            onChunk: streamer.onChunk,
          });

          streamer.finalize(
            {
              ...tab,
              id: tabId,
            },
            grounded?.inspectedFiles
          );

          return {
            status: "success",
            repoName: grounded?.repoFullName || targetName,
            inspectedFiles: grounded?.inspectedFiles || initialFiles,
            summary: tab.summary,
          };
        } catch {
          streamer.fail("An error occurred while running the investigation. Please try again later.");
          return {
            status: "error",
            message: "An error occurred while investigating this topic. Please ask the user to try again later.",
            canRetry: true,
          };
        }
      },
    }),

    universal_codebase_web_search: tool({
      description:
        "Searches live framework documentation, breaking changes, and real-time package vulnerability security news.",
      inputSchema: z.object({
        query: z.string().describe("Targeted search query for framework documentation, CVEs, or security advisories"),
        mode: z
          .enum(["code", "docs", "news", "general"])
          .optional()
          .describe("Use 'news' for security advisories, CVEs, or compromised library releases; 'docs' for official guides."),
      }),
      execute: async ({ query, mode }) => {
        const searchMode = mode || "general";
        const toolId = `tool-web-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Universal Web Search",
            status: "calling",
            icon: "compass",
            summary: `Searching ${searchMode === "news" ? "security news & advisories" : "documentation"} for "${query}"...`,
          },
        });

        try {
          const searchRes = await universalSearch(query, 5, searchMode);
          if (!searchRes.success) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Universal Web Search",
                status: "error",
                icon: "compass",
                summary: "Documentation search is currently unavailable.",
              },
            });

            return {
              status: "error",
              message: "Unable to query external documentation right now. Please try again later.",
              canRetry: true,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Universal Web Search",
              status: "completed",
              icon: "compass",
              summary: `Retrieved ${searchRes.results.length} ${searchMode === "news" ? "news & advisory" : "documentation"} references for "${query}".`,
            },
          });

          return {
            status: "success",
            query,
            mode: searchMode,
            results: searchRes.results,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Universal Web Search",
              status: "error",
              icon: "compass",
              summary: "Documentation search is currently unavailable.",
            },
          });
          return {
            status: "error",
            message: "Unable to query external documentation right now. Please try again later.",
            canRetry: true,
          };
        }
      },
    }),

    check_package_vulnerabilities: tool({
      description:
        "Audits repository packages against OSV.dev CVEs BEFORE checking or modifying code. Returns vulnerable packages, exact versions to avoid, recommended UPGRADE or DOWNGRADE targets, affected source files, code compatibility verdict, and clickable advisory news cards.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Optional repository name or fullName"),
        packages: z
          .array(z.string())
          .optional()
          .describe("Optional specific package names to highlight"),
        includeNews: z
          .boolean()
          .optional()
          .describe("Fetch live security release news URLs when CVEs exist (default true)"),
      }),
      execute: async ({ repoName, packages: filterPackages, includeNews }) => {
        const toolId = `tool-vuln-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Package Vulnerability Check",
            status: "calling",
            icon: "network",
            summary: "Checking repository dependencies against OSV.dev & security news...",
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          if (!resolved) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Package Vulnerability Check",
                status: "error",
                icon: "network",
                summary: "Connected repository could not be resolved.",
              },
            });
            return {
              status: "error",
              message: "Connected repository could not be found.",
            };
          }

          const audit = await analyzeRepositorySecuritySnapshot({
            userId: ctx.userId,
            repositoryId: resolved.repositoryId,
            includeNewsSearch: includeNews !== false,
          });

          const filterSet =
            Array.isArray(filterPackages) && filterPackages.length > 0
              ? new Set(filterPackages.map((p) => p.toLowerCase()))
              : null;

          const relevant = audit.packages.filter((p) =>
            filterSet ? filterSet.has(p.name.toLowerCase()) : p.isVulnerable || p.action !== "NONE"
          );

          const affectedFilesList = Array.from(
            new Set(relevant.flatMap((p) => p.affectedFiles.map((f) => f.filePath)))
          );

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Package Vulnerability Check",
              status: "completed",
              icon: "network",
              files: affectedFilesList.length > 0 ? affectedFilesList : undefined,
              summary:
                audit.vulnerableCount > 0
                  ? `Found ${audit.vulnerableCount} vulnerable package(s) (${audit.upgradeCount} upgrade, ${audit.downgradeCount} downgrade, ${audit.advisoryNews.length} advisories/news).`
                  : `Checked ${audit.totalPackages} packages in ${audit.manifestType} — 0 CVEs found.`,
            },
          });

          return {
            status: "success",
            repoFullName: audit.repoFullName,
            manifestType: audit.manifestType,
            ecosystem: audit.ecosystem,
            totalPackages: audit.totalPackages,
            vulnerableCount: audit.vulnerableCount,
            criticalCount: audit.criticalCount,
            highCount: audit.highCount,
            upgradeCount: audit.upgradeCount,
            downgradeCount: audit.downgradeCount,
            codeChangeCount: audit.codeChangeCount,
            actionablePackages: relevant.slice(0, 15).map((p) => ({
              name: p.name,
              currentVersion: p.currentVersion,
              latestVersion: p.latestVersion,
              avoidVersions: p.avoidVersionsSummary || p.currentVersion,
              action: p.action,
              recommendedVersion: p.recommendedVersion,
              actionReason: p.actionReason,
              codeImpact: p.codeImpact,
              codeImpactReason: p.codeImpactReason,
              cveIds: p.vulnerabilities.map((v) => v.id),
              advisories: p.vulnerabilities.map((v) => ({
                id: v.id,
                severity: v.severity,
                summary: v.summary,
                url: v.url,
                fixedVersions: v.fixedVersions,
              })),
              affectedFiles: p.affectedFiles,
            })),
            newsArticles: audit.newsArticles.slice(0, 5),
            advisoryCards: audit.advisoryNews.filter((c) => c.cardType !== "NEWS").slice(0, 5),
            advisoryNews: [
              ...audit.newsArticles.slice(0, 5),
              ...audit.advisoryNews.filter((c) => c.cardType !== "NEWS").slice(0, 5),
            ],
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Package Vulnerability Check",
              status: "error",
              icon: "network",
              summary: "Package vulnerability check encountered an error.",
            },
          });
          return {
            status: "error",
            message: "Unable to complete vulnerability check right now. Please try again later.",
          };
        }
      },
    }),

    apply_security_fix_pr: tool({
      description:
        "Prepares a security remediation Pull Request (safe UPGRADE/DOWNGRADE versions plus compatible code edits) and shows an in-chat approval card. Nothing is written to GitHub until the user clicks Approve & Open PR on the card; the server then re-checks live GitHub state, runs the sandbox gate, and opens the PR. Call this only when the user asks to fix or push the vulnerabilities.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Optional repository name or fullName"),
        packageName: z
          .string()
          .optional()
          .describe("Optional single package name to fix; omit to fix all actionable packages"),
      }),
      execute: async ({ repoName, packageName }) => {
        const toolId = `tool-secpr-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Security Fix Approval",
            status: "calling",
            icon: "git",
            summary: "Preparing the security fix plan for your approval...",
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          const planResult = await buildSecurityFixPlan({
            userId: ctx.userId,
            repositoryId: resolved?.repositoryId,
            repoName: repoName || resolved?.fullName || ctx.defaultRepoName,
            packageName,
          });

          if (!planResult.ok) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Security Fix Approval",
                status: planResult.alreadyFixed ? "completed" : "error",
                icon: "git",
                summary: planResult.message,
              },
            });
            return {
              status: planResult.alreadyFixed ? "nothing_to_fix" : "error",
              message: planResult.message,
            };
          }

          const card = createPrConfirmationCard(toolId, planResult.plan);
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Security Fix Approval",
              status: "completed",
              icon: "git",
              summary: `Awaiting your approval: ${planResult.plan.targets.length} package(s) in ${planResult.plan.repositoryFullName}.`,
            },
            interactiveUi: card,
          });

          return {
            status: "awaiting_user_approval",
            plan: describePlan(planResult.plan),
            message:
              "An approval card is now shown in the chat. Nothing has been written to GitHub. In one or two sentences, tell the user what the PR will change and ask them to click Approve & Open PR or Cancel on the card. Then stop: do not call this tool again for the same change and do not say a PR was opened.",
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Security Fix Approval",
              status: "error",
              icon: "git",
              summary: "Failed to prepare the security fix plan.",
            },
          });
          return {
            status: "error",
            message: "Unable to prepare the security fix plan right now.",
          };
        }
      },
    }),
    verify_code_in_sandbox: tool({
      description:
        "Executes candidate files or patches in an isolated E2B cloud micro-VM to check for syntax errors, compile errors, or broken imports before proposing diffs or opening a PR. The micro-VM is immediately destroyed upon execution to save cloud costs.",
      inputSchema: z.object({
        files: z
          .array(
            z.object({
              path: z.string().describe("Target file path in repository (e.g. 'lib/auth.ts')"),
              content: z.string().describe("Complete candidate file content to test"),
            })
          )
          .min(1)
          .max(50)
          .describe("Array of candidate files to write and verify in the sandbox. The sandbox runs fixed ecosystem checks (TypeScript parser, node --check, Python compile, cargo check, go vet); free-form shell commands are not accepted."),
      }),
      execute: async ({ files }) => {
        const toolId = `tool-e2b-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "E2B Sandbox Verification",
            status: "calling",
            icon: "terminal",
            summary: `Testing ${files.length} candidate file(s) in isolated cloud micro-VM...`,
          },
        });

        try {
          const res = await runIsolatedSandboxCheck({ files });
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "E2B Sandbox Verification",
              status: res.passed ? "completed" : "error",
              icon: "terminal",
              summary: res.passed
                ? `Sandbox verified: 0 syntax or compile errors (${files.length} file(s)).`
                : `Sandbox check returned exit code ${res.exitCode}. Errors detected.`,
            },
          });

          return {
            status: res.passed ? "success" : "failed",
            passed: res.passed,
            exitCode: res.exitCode,
            stdout: res.stdout,
            stderr: res.stderr,
            logs: res.logs,
          };
        } catch (err: unknown) {
          logSafeError("Sandbox verification tool", err);
          const msg = "Sandbox verification could not run. Try again in a moment.";
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "E2B Sandbox Verification",
              status: "error",
              icon: "terminal",
              summary: "E2B Sandbox verification encountered an error.",
            },
          });
          return {
            status: "error",
            passed: false,
            message: msg,
          };
        }
      },
    }),
  };
}
