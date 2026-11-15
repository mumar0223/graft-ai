import { tool } from "ai";
import { z } from "zod";
import { createTabStreamer, normalizeInspectedFiles, type TabDeltaEmitter } from "../tab-streamer";
import type { SubAgentResultTab, ToolCallItem } from "../types";
import { runAstDeprecationSubAgent } from "../subagents/ast-deprecation";
import { runDependencyTracerSubAgent } from "../subagents/dependency-tracer";
import { runMigrationSynthesizerSubAgent } from "../subagents/migration-synthesizer";
import { runCustomArchaeologistSubAgent } from "../subagents/custom-subagent";
import { universalSearch } from "./universal-search";
import {
  analyzeRepositorySecuritySnapshot,
  applySecurityFixesWithPreCheck,
} from "@/lib/security/vulnerability-advisor";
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
        "Creates a GitHub Pull Request applying safe UPGRADE/DOWNGRADE dependency versions and compatible code edits. ONLY call after the user explicitly confirms pushing/fixing the vulnerabilities. Re-checks live GitHub state before pushing so already-fixed or open-PR vulnerabilities are never duplicated.",
      inputSchema: z.object({
        repoName: z.string().optional().describe("Optional repository name or fullName"),
        packageName: z
          .string()
          .optional()
          .describe("Optional single package name to fix; omit to fix all actionable packages"),
        userConfirmed: z
          .boolean()
          .describe("Must be true only when the user explicitly asked or confirmed to push this security fix PR."),
      }),
      execute: async ({ repoName, packageName, userConfirmed }) => {
        if (!userConfirmed) {
          return {
            status: "confirmation_required",
            message:
              "Ask the user to confirm before creating and pushing a security remediation Pull Request to GitHub.",
          };
        }

        const toolId = `tool-secpr-${Date.now()}`;
        ctx.onToolDelta?.({
          toolCall: {
            id: toolId,
            toolName: "Security Remediation PR",
            status: "calling",
            icon: "git",
            summary: "Verifying live GitHub manifest & open PRs before applying security fix...",
          },
        });

        try {
          const resolved = await resolveTargetRepo(repoName);
          const result = await applySecurityFixesWithPreCheck({
            userId: ctx.userId,
            repositoryId: resolved?.repositoryId,
            repoName: repoName || resolved?.name || ctx.defaultRepoName,
            packageName,
          });

          if (!result.ok) {
            ctx.onToolDelta?.({
              toolCall: {
                id: toolId,
                toolName: "Security Remediation PR",
                status: result.alreadyFixed ? "completed" : "error",
                icon: "git",
                summary: result.alreadyFixed
                  ? "Already patched or security PR already open — skipped push."
                  : result.error,
              },
            });

            return {
              status: result.alreadyFixed ? "already_fixed" : "error",
              alreadyFixed: Boolean(result.alreadyFixed),
              existingPrUrl: result.existingPrUrl,
              reconnectRequired: result.reconnectRequired,
              verificationFailed: Boolean(result.verificationFailed),
              diagnostics: result.diagnostics,
              message: result.error,
              instruction: result.verificationFailed
                ? "E2B Sandbox verification detected compiler/syntax errors. Inspect the compiler diagnostics, update the affected files using your code tools, test with verify_code_in_sandbox, and re-push the verified fix."
                : undefined,
            };
          }

          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Security Remediation PR",
              status: "completed",
              icon: "git",
              files: result.committedFiles,
              summary: `Opened Security PR #${result.prNumber} updating ${result.committedFiles.length} file(s).`,
            },
          });

          return {
            status: "success",
            branchName: result.branchName,
            prNumber: result.prNumber,
            prUrl: result.prUrl,
            prTitle: result.prTitle,
            committedFiles: result.committedFiles,
          };
        } catch {
          ctx.onToolDelta?.({
            toolCall: {
              id: toolId,
              toolName: "Security Remediation PR",
              status: "error",
              icon: "git",
              summary: "Failed to verify or open security remediation PR.",
            },
          });
          return {
            status: "error",
            message: "Unable to push security remediation Pull Request right now.",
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
          .describe("Array of candidate files to write and verify in the sandbox"),
        command: z
          .string()
          .optional()
          .describe(
            "Optional verification command to execute (e.g. 'node --check lib/auth.ts', 'python3 -m py_compile app.py'). Defaults to ecosystem syntax check."
          ),
      }),
      execute: async ({ files, command }) => {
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
          const res = await runIsolatedSandboxCheck({ files, command });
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
          const msg = err instanceof Error ? err.message : String(err);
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
