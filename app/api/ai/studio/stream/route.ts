import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runAutonomousStreamSession } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getStudioTools, type StudioInteractiveUi } from "@/lib/ai/studio-tools";
import { buildRawConversationMessages } from "@/lib/ai/conversation-history";
import { getPromptSecurityContextSnapshot } from "@/lib/security/vulnerability-advisor";
import type { ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const {
      prompt,
      conversationId: existingConversationId,
      toolResponse,
      assistantMessageId,
    } = body;

    const isToolContinuation = Boolean(toolResponse && toolResponse.selection);

    if (!isToolContinuation && (!prompt || typeof prompt !== "string" || !prompt.trim())) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Determine the actual model prompt
    const modelPrompt = isToolContinuation
      ? `[Tool Response] Target repository selected: "${toolResponse.selection.repoName}" (branch: "${
          toolResponse.selection.branch || "main"
        }"). Proceed directly with the autonomous inspection and modernization.`
      : prompt.trim();

    // 1. Find & verify ownership, or create studio conversation
    let convId = existingConversationId as string | undefined;
    if (convId) {
      const ownedConv = await prisma.agentStudioConversation.findFirst({
        where: { id: convId, userId: session.user.id },
        select: { id: true },
      });
      if (!ownedConv) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }
      await prisma.agentStudioConversation.update({
        where: { id: convId },
        data: { updatedAt: new Date() },
      });
    } else {
      const title = modelPrompt.slice(0, 36) + (modelPrompt.length > 36 ? "..." : "");
      const created = await prisma.agentStudioConversation.create({
        data: {
          userId: session.user.id,
          title,
        },
      });
      convId = created.id;
    }

    // 2. Persist user message ONLY when this is a real user prompt (NOT a tool continuation)
    if (!isToolContinuation) {
      await prisma.agentStudioMessage.create({
        data: {
          conversationId: convId,
          role: "user",
          content: modelPrompt,
        },
      });
    }

    // 2b. Load last 15 raw messages in conversation (no summarization or compaction)
    const recentRows = await prisma.agentStudioMessage.findMany({
      where: { conversationId: convId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { role: true, content: true },
    });
    const rawMessages = buildRawConversationMessages(recentRows, modelPrompt);

    // 3. Track tool calls, sub-agent tabs, and interactive UI states
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    let activeInteractiveUi: StudioInteractiveUi | null = null;
    let fullThoughtsText = "";

    // Pre-populate if continuing an existing assistant message
    let baseDuration = 0;
    let baseThoughts = "";
    let existingAssistantMessage: Awaited<ReturnType<typeof prisma.agentStudioMessage.findFirst>> = null;

    if (isToolContinuation) {
      if (assistantMessageId) {
        existingAssistantMessage = await prisma.agentStudioMessage.findFirst({
          where: { id: assistantMessageId, conversationId: convId },
        });
      }
      // If not found by ID (e.g. temporary client ID), find the latest assistant message in this conversation
      if (!existingAssistantMessage && convId) {
        existingAssistantMessage = await prisma.agentStudioMessage.findFirst({
          where: { conversationId: convId, role: "assistant" },
          orderBy: { createdAt: "desc" },
        });
      }

      if (existingAssistantMessage) {
        if (existingAssistantMessage.thinking) {
          try {
            const th =
              typeof existingAssistantMessage.thinking === "string"
                ? JSON.parse(existingAssistantMessage.thinking)
                : existingAssistantMessage.thinking;
            baseDuration = Number(th.durationSeconds) || 0;
            baseThoughts = String(th.thoughts || "");
          } catch {}
        }
        // When continuing from an interactive tool confirmation, do NOT carry forward the interactive selector tool
        if (existingAssistantMessage.toolCalls) {
          try {
            const tcList =
              typeof existingAssistantMessage.toolCalls === "string"
                ? JSON.parse(existingAssistantMessage.toolCalls)
                : existingAssistantMessage.toolCalls;
            if (Array.isArray(tcList)) {
              for (const tc of tcList) {
                if (tc.name !== "ask_repository_selection") {
                  toolCallsMap.set(tc.id, tc);
                }
              }
            }
          } catch {}
        }
        if (existingAssistantMessage.subAgentData) {
          try {
            const tabsList =
              typeof existingAssistantMessage.subAgentData === "string"
                ? JSON.parse(existingAssistantMessage.subAgentData)
                : existingAssistantMessage.subAgentData;
            if (Array.isArray(tabsList)) {
              subAgentTabs.push(...tabsList);
            }
          } catch {}
        }
      }
    }

    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        let isClosed = false;

        const safeClose = () => {
          if (isClosed) return;
          isClosed = true;
          try {
            controller.close();
          } catch {
            // Already closed by client abort or stream runtime
          }
        };

        const onAbort = () => {
          safeClose();
        };

        req.signal.addEventListener("abort", onAbort);

        const sendEvent = (event: string, data: unknown) => {
          if (isClosed || req.signal.aborted) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          } catch {
            // Stream closed by client
            safeClose();
          }
        };

        // Notify client of conversationId and message continuation target
        sendEvent("conversation_init", {
          conversationId: convId,
          assistantMessageId: isToolContinuation ? assistantMessageId : undefined,
          baseDuration,
          baseThoughts,
        });

        const startTime = Date.now();

        try {
          const model = getVertexModel();
          const tools = getStudioTools({
            userId: session.user!.id,
            onToolDelta: ({ toolCall, subAgentTab, interactiveUi }) => {
              toolCallsMap.set(toolCall.id, toolCall);
              if (subAgentTab) {
                const existingIdx = subAgentTabs.findIndex((t) => t.id === subAgentTab.id);
                if (existingIdx >= 0) {
                  subAgentTabs[existingIdx] = subAgentTab;
                } else {
                  subAgentTabs.push(subAgentTab);
                }
              }
              if (interactiveUi) {
                activeInteractiveUi = interactiveUi;
              }

              sendEvent("tool_update", {
                toolCalls: Array.from(toolCallsMap.values()),
                subAgentTabs,
                interactiveUi: activeInteractiveUi,
              });
            },
          });

          const securitySnapshotBlock = await getPromptSecurityContextSnapshot({
            userId: session.user!.id,
          });

          const systemPrompt = `You are the Lead Modernization Architect of the Graft Agent Studio.
You orchestrate real codebase inspection, specialized sub-agents, and pipeline execution to inspect codebases, calculate breaking blast radii, synthesize PR recipes, and modernize legacy software.

LIVE REPOSITORY VULNERABILITY SUMMARY (AUTO-LOADED):
${securitySnapshotBlock}

AVAILABLE OPERATIONAL TOOLS:
1. ask_repository_selection: When the user asks to inspect, modernize, audit, or sweep a repository and has NOT specified which connected repository to target, or when multiple matches exist, call this tool. It renders an inline searchable selector with health scores.
2. list_repo_files: Lists verified file paths in the target repository. Always discover exact filenames before claiming stack or path details.
3. search_code: Searches real source lines, filenames, symbols, and recorded AST findings across the repository.
4. read_repo_file: Reads real GitHub file contents! Supports reading one file (\`path\`), multiple files IN PARALLEL (\`paths: [...]\` or \`ranges: [...]\`), and smart line-window slicing (\`startLine\` / \`endLine\`, max 350 lines per call). Large files >450 lines automatically return lines 1-250 + a symbol outline so you only inspect relevant lines.
5. run_ast_deprecation_subagent: Dispatches the AST Deprecation Auditor grounded in real repository files & findings.
6. run_dependency_tracer_subagent: Dispatches the Dependency Graph Tracer grounded in verified graph edges & source imports.
7. run_migration_synthesizer_subagent: Synthesizes automated PR patch diffs grounded in real source files & package.json.
8. search_workspace: Searches across ALL connected repositories, flagged AST symbols, recent scan jobs, and workspace pages when exploring broadly before targeting one repo.
9. universal_codebase_web_search: Searches technical library docs & migration guides for code upgrades.
10. web_search: Searches the live web for tech news, recent announcements, CVE advisories, release notes, non-code docs, and general web articles.
11. run_codebase_doctor: Audits codebase architecture, computes health score, and updates 3D map nodes.
12. run_pipeline_stage: Launches ANY specific stage (1-5) or full pipeline via background worker.
13. trigger_repository_sweep: Triggers a full 5-stage background sweep.
14. set_repository_schedule: Configures automated nightly/weekly sweep timing.
15. get_staged_diffs: Retrieves pending deprecation findings and staged patches.
16. run_custom_subagent: Deep-dive custom codebase archaeologist grounded in real repository files.
17. check_package_vulnerabilities: Checks repository packages against OSV.dev & live security news BEFORE inspecting or modifying code, returning exact versions to avoid, UPGRADE/DOWNGRADE targets, code compatibility verdict, and separated \`newsArticles\` (with thumbnails, max 5) + \`advisoryCards\` (max 5).
18. apply_security_fix_pr: Pushes a security remediation Pull Request after re-verifying live GitHub manifest & open PRs (prevents duplicate PRs if already patched). ONLY call when the user confirms pushing the security fix (\`userConfirmed: true\`).
19. push_to_github_pr: Commits real code changes / staged patches to a new branch and opens a Pull Request on GitHub.
20. verify_code_in_sandbox: Executes candidate files in an isolated E2B cloud micro-VM to test for compiler or syntax errors before proposing diffs or opening a PR.

CRITICAL GROUNDING, PARALLEL EXECUTION & SAFETY RULES:
- E2B SANDBOX VERIFICATION & REPAIR: Proactively call \`verify_code_in_sandbox\` to test candidate code in E2B before proposing diffs or opening a PR. When \`apply_security_fix_pr\` or \`push_to_github_pr\` returns compiler diagnostics, read the error trace, repair the files, re-verify with \`verify_code_in_sandbox\`, and re-push the working code.
- PRE-CODE VULNERABILITY GATE & GUARDED FIX PUSH: Always respect the LIVE REPOSITORY VULNERABILITY SUMMARY above and run \`check_package_vulnerabilities\` FIRST before inspecting or modifying source code. NEVER invoke \`apply_security_fix_pr\` or \`push_to_github_pr\` without explicit user ask/confirmation (when CVEs are unpatched, inform the user and offer to apply & open the PR upon confirmation; \`apply_security_fix_pr\` re-checks live GitHub state before pushing).
- SECURITY NEWS (MAX 5 WITH IMAGES) & ADVISORIES (MAX 5): Whenever \`check_package_vulnerabilities\` finds CVEs OR the user asks about security news, advisories, or package versions to avoid (use \`web_search\` or \`universal_codebase_web_search({ query, mode: "news" })\` for live releases/news), output BOTH:
  1. A GFM summary table (\`| Library | Avoid Versions | Safe Target | Action | Code Impact |\`), AND
  2. A clickable \`\`\`news-cards JSON block using ONLY exact verified \`https://\` URLs & image URLs returned by tools (at most 5 \`"cardType": "NEWS"\` items with \`imageUrl\`/\`thumbnailUrl\` + 5 \`"cardType": "RELEASE_ADVISORY"\` items: \`{ "items": [{ "cardType": "NEWS"|"RELEASE_ADVISORY", "packageName": "...", "title": "...", "severity": "CRITICAL|HIGH|MODERATE|NEWS", "avoidVersions": "...", "action": "UPGRADE|DOWNGRADE", "recommendedVersion": "...", "summary": "...", "source": "...", "publishedAt": "...", "imageUrl": "https://...", "thumbnailUrl": "https://...", "url": "https://..." }] }\`). Never fabricate links or images.
- READ REAL CODE FIRST & VERIFY IN PARALLEL: Never invent dependencies, frameworks, or files (e.g. do NOT hallucinate Python/LangChain/Pydantic/OpenAI v0 unless actually found via \`read_repo_file\` / \`search_code\`). When checking multiple files, pass \`paths: [...]\` in parallel or invoke sub-agents in parallel.
- STRICT PR PUSH PERMISSION: NEVER invoke \`push_to_github_pr\` automatically after an audit, scan, or diff generation. ONLY invoke \`push_to_github_pr\` when the user EXPLICITLY tells you to push changes to GitHub or open a Pull Request. Read affected files first with \`read_repo_file\` and pass complete updated file contents in \`files\` when creating code changes via chat.
- BACKGROUND TOOL ERRORS: If a background pipeline/sweep tool returns an error saying dispatch could not start, do NOT stop or invent stack traces/ports/commands; simply inform the user that an error occurred starting the background task and ask them to try again later, and offer/perform direct file inspection via \`read_repo_file\` if helpful.
- DEDICATED STREAMING TABS & CONCISE BRIEFING: Each sub-agent streams its findings directly into its own Swarm Tab (<SwarmTabs>). After all sub-agents complete, deliver a crisp 2-4 sentence Executive Briefing below the tabs without duplicating diffs or full tables.
- FORMATTING: Use GitHub-Flavored Markdown tables (\`| Col | Col |\`), NEVER ASCII \`+---+\` box tables inside code blocks. Tag every code block cleanly (\`\`\`ts, \`\`\`tsx, \`\`\`diff, \`\`\`json). In \`\`\`mermaid diagrams, quote node labels with spaces or punctuation (\`A["label"]\`). When visualizing real metrics or counts retrieved by tools, you may emit an interactive \`\`\`chart JSON block (\`{ "chartType": "bar" | "line" | "area" | "pie", "title": "...", "data": [...] }\`).
- CASUAL CHAT & DIRECT QUESTIONS: If the user sends a greeting or general question that doesn't require repo tools, answer conversationally without invoking tools.`;

          const { fullAssistantText, fullThoughtsText: sessionThoughts } =
            await runAutonomousStreamSession({
              model,
              system: systemPrompt,
              initialMessages: rawMessages,
              tools,
              callbacks: {
                onThoughtDelta: (delta) => {
                  fullThoughtsText += delta;
                  sendEvent("thought_delta", { delta });
                },
                onTextDelta: (delta) => {
                  sendEvent("text_delta", { delta });
                },
              },
              options: {
                maxRounds: 5,
                maxStepsPerRound: 10,
                temperature: 0.2,
                rolePromptContext: "autonomous codebase modernization and architecture inspection",
              },
            });

          const currentDuration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const totalDuration = baseDuration + currentDuration;
          const combinedThoughts = [baseThoughts, (sessionThoughts || fullThoughtsText).trim()]
            .filter(Boolean)
            .join("\n");

          let finalAssistantMessageId = assistantMessageId;

          // Preserve tool state: mark interactiveUi as submitted so reloading permanently displays the Markdown Detail Card
          let preservedInteractiveUi: Record<string, unknown> | null = null;
          if (existingAssistantMessage?.interactiveUi) {
            try {
              preservedInteractiveUi = (
                typeof existingAssistantMessage.interactiveUi === "string"
                  ? JSON.parse(existingAssistantMessage.interactiveUi)
                  : existingAssistantMessage.interactiveUi
              ) as Record<string, unknown>;
            } catch {}
          }

          const resolvedInteractiveUi = toolResponse?.selection
            ? {
                type: (preservedInteractiveUi?.type as string) || "repo_selector",
                status: "submitted",
                selected: toolResponse.selection,
                data: preservedInteractiveUi?.data || undefined,
              }
            : activeInteractiveUi || preservedInteractiveUi || null;

          // Unconditionally persist to PostgreSQL with safe catch (handles mid-stream deletion gracefully)
          try {
            if (isToolContinuation && existingAssistantMessage) {
              // Update the existing assistant message in PostgreSQL with submitted tool state
              finalAssistantMessageId = existingAssistantMessage.id;
              await prisma.agentStudioMessage.update({
                where: { id: existingAssistantMessage.id },
                data: {
                  content: fullAssistantText,
                  thinking: JSON.stringify({
                    durationSeconds: totalDuration,
                    thoughts: combinedThoughts,
                  }),
                  toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                  subAgentData: JSON.stringify(subAgentTabs),
                  interactiveUi: resolvedInteractiveUi ? JSON.stringify(resolvedInteractiveUi) : null,
                },
              });
            } else {
              // Normal initial turn -> persist and capture real ID for the client
              const createdMsg = await prisma.agentStudioMessage.create({
                data: {
                  conversationId: convId,
                  role: "assistant",
                  content: fullAssistantText,
                  thinking: JSON.stringify({
                    durationSeconds: totalDuration,
                    thoughts: combinedThoughts,
                  }),
                  toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                  subAgentData: JSON.stringify(subAgentTabs),
                  interactiveUi: resolvedInteractiveUi ? JSON.stringify(resolvedInteractiveUi) : null,
                },
              });
              finalAssistantMessageId = createdMsg.id;
            }
          } catch (persistErr) {
            console.warn("[Studio Stream] Failed to persist message (conversation may have been deleted):", persistErr);
          }

          sendEvent("done", {
            conversationId: convId,
            assistantMessageId: finalAssistantMessageId,
            durationSeconds: totalDuration,
            thoughts: combinedThoughts,
            toolCalls: Array.from(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: resolvedInteractiveUi || null,
          });

          safeClose();
        } catch (err) {
          if (!req.signal.aborted && !isClosed) {
            console.error("[Agent Studio Stream] Error:", err);
            sendEvent("error", { error: "An error occurred while generating a response. Please try again later." });
          }
          safeClose();
        } finally {
          req.signal.removeEventListener("abort", onAbort);
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        Connection: "keep-alive",
      },
    });
  } catch (err) {
    console.error("[Agent Studio Stream] Request setup error:", err);
    return NextResponse.json(
      { error: "Failed to start Agent Studio stream" },
      { status: 500 }
    );
  }
}
