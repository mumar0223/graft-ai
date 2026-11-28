import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runAutonomousStreamSession } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getStudioTools, type StudioInteractiveUi } from "@/lib/ai/studio-tools";
import { buildRawConversationMessages } from "@/lib/ai/conversation-history";
import { getPromptSecurityContextSnapshot } from "@/lib/security/vulnerability-advisor";
import { normalizeUtcOffsetMinutes } from "@/lib/automation/schedule";
import {
  buildPrContinuationPrompt,
  executePrConfirmation,
  parsePrConfirmationCard,
} from "@/lib/ai/pr-confirmation";
import {
  isPrConfirmationToolResponse,
  parseInteractiveUi,
  redactInteractiveUiForClient,
  type PrConfirmationCard,
} from "@/lib/ai/pr-confirmation-types";
import type { ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";
import { SSE_KEEPALIVE_MS, createToolDeltaEncoder, toSseToolCalls } from "@/lib/ai/stream-events";

export const dynamic = "force-dynamic";
// Vercel function limit for this route (the Hobby maximum). Other hosts ignore it.
export const maxDuration = 300;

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
    const utcOffsetMinutes = normalizeUtcOffsetMinutes(body?.utcOffsetMinutes);

    // Two continuation kinds reuse the same assistant bubble: the repo selector and the PR approval card.
    const isPrConfirmation = isPrConfirmationToolResponse(toolResponse);
    const isRepoSelection = !isPrConfirmation && Boolean(toolResponse && toolResponse.selection);
    const isToolContinuation = isPrConfirmation || isRepoSelection;

    if (!isToolContinuation && (!prompt || typeof prompt !== "string" || !prompt.trim())) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }
    if (isPrConfirmation && (typeof existingConversationId !== "string" || typeof assistantMessageId !== "string")) {
      return NextResponse.json({ error: "Approval requires the conversation and message IDs." }, { status: 400 });
    }

    // Determine the actual model prompt (PR approvals get a server-written prompt after execution)
    const modelPrompt = isRepoSelection
      ? `[Tool Response] Target repository selected: "${toolResponse.selection.repoName}" (branch: "${
          toolResponse.selection.branch || "main"
        }"). Proceed directly with the autonomous inspection and modernization.`
      : isPrConfirmation
        ? ""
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
    let rawMessages = isPrConfirmation ? [] : buildRawConversationMessages(recentRows, modelPrompt);

    // 3. Track tool calls, sub-agent tabs, and interactive UI states
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    let activeInteractiveUi: StudioInteractiveUi | null = null;
    let fullThoughtsText = "";

    // Pre-populate if continuing an existing assistant message
    let baseDuration = 0;
    let baseThoughts = "";
    let baseContent = "";
    let existingAssistantMessage: Awaited<ReturnType<typeof prisma.agentStudioMessage.findFirst>> = null;
    // The answered card (submitted repo selector or processing/answered PR card) for this bubble.
    let continuationUi: StudioInteractiveUi | null = null;
    let prCard: PrConfirmationCard | null = null;

    if (isPrConfirmation) {
      // Exact match only: the card must live on this message in this owned conversation.
      existingAssistantMessage = await prisma.agentStudioMessage.findFirst({
        where: { id: assistantMessageId, conversationId: convId, role: "assistant" },
      });
      const card = parsePrConfirmationCard(existingAssistantMessage?.interactiveUi);
      if (!existingAssistantMessage || !card || card.toolId !== toolResponse.cardId) {
        return NextResponse.json({ error: "Approval card not found." }, { status: 404 });
      }
      if (card.status !== "pending") {
        return NextResponse.json({ error: "This approval card was already answered." }, { status: 409 });
      }
      const processingCard: PrConfirmationCard = {
        ...card,
        status: "processing",
        selected: { decision: toolResponse.decision },
      };
      // Atomic claim: only one request can move the card out of "pending".
      const claimed = await prisma.agentStudioMessage.updateMany({
        where: { id: existingAssistantMessage.id, interactiveUi: existingAssistantMessage.interactiveUi },
        data: { interactiveUi: JSON.stringify(processingCard) },
      });
      if (claimed.count !== 1) {
        return NextResponse.json({ error: "This approval card was already answered." }, { status: 409 });
      }
      prCard = processingCard;
      continuationUi = processingCard;
      baseContent = (existingAssistantMessage.content || "").trimEnd();
    } else if (isRepoSelection) {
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
      const preserved = parseInteractiveUi(existingAssistantMessage?.interactiveUi);
      continuationUi = {
        type: (preserved?.type as StudioInteractiveUi["type"]) || "repo_selector",
        toolId: typeof preserved?.toolId === "string" ? preserved.toolId : "tool-repo-select",
        status: "submitted",
        selected: toolResponse.selection,
        data: preserved?.data || undefined,
      };
    }

    if (isToolContinuation && existingAssistantMessage) {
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
      // Clear the answered card's pending tool row so the old "awaiting" state never comes back.
      if (existingAssistantMessage.toolCalls) {
        try {
          const tcList =
            typeof existingAssistantMessage.toolCalls === "string"
              ? JSON.parse(existingAssistantMessage.toolCalls)
              : existingAssistantMessage.toolCalls;
          if (Array.isArray(tcList)) {
            for (const tc of tcList as ToolCallItem[]) {
              if (isRepoSelection && tc.toolName === "Repository Selector") continue;
              if (prCard && tc.id === prCard.toolId) continue;
              toolCallsMap.set(tc.id, tc);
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

    const encoder = new TextEncoder();
    // Narrowed copy for the nested finishTurn() below (closures lose the narrowing of `convId`).
    const studioConversationId: string = convId;

    const stream = new ReadableStream({
      async start(controller) {
        let isClosed = false;
        let keepAliveTimer: ReturnType<typeof setInterval> | null = null;

        const safeClose = () => {
          if (keepAliveTimer) {
            clearInterval(keepAliveTimer);
            keepAliveTimer = null;
          }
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

        const enqueueRaw = (chunk: string) => {
          if (isClosed || req.signal.aborted) return;
          try {
            controller.enqueue(encoder.encode(chunk));
          } catch {
            // Stream closed by client
            safeClose();
          }
        };

        const sendEvent = (event: string, data: unknown) => {
          enqueueRaw(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
        };

        // SSE comment lines keep the connection open during long silent tools; clients ignore them.
        keepAliveTimer = setInterval(() => enqueueRaw(": ping\n\n"), SSE_KEEPALIVE_MS);

        const currentUi = () => redactInteractiveUiForClient(activeInteractiveUi ?? continuationUi);
        const encodeToolDelta = createToolDeltaEncoder();

        // Notify client of conversationId and message continuation target
        sendEvent("conversation_init", {
          conversationId: convId,
          assistantMessageId: isToolContinuation
            ? existingAssistantMessage?.id ?? assistantMessageId
            : undefined,
          baseDuration,
          baseThoughts,
          baseContent: prCard ? baseContent : undefined,
        });
        if (continuationUi) {
          // Show the answered card immediately so the old buttons never reappear.
          sendEvent("tool_update", {
            toolCalls: toSseToolCalls(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: currentUi(),
          });
        }

        const startTime = Date.now();
        // True once anything visible streamed (tool calls, tabs, text, PR receipt); a later failure then saves it.
        let producedOutput = false;

        try {
          // 3b. PR approval: the server executes the decision before the model resumes.
          if (prCard && existingAssistantMessage) {
            const decision = toolResponse.decision as "approve" | "reject";
            const execToolId = `tool-pr-decision-${Date.now()}`;
            const execLabel = prCard.data.kind === "security_fix" ? "Security Fix PR" : "GitHub Push & PR";
            if (decision === "approve") {
              toolCallsMap.set(execToolId, {
                id: execToolId,
                toolName: execLabel,
                status: "calling",
                icon: "git-pull-request",
                summary: "Approved. Re-checking live GitHub state and running the sandbox gate...",
              });
              sendEvent("tool_update", {
                toolCalls: toSseToolCalls(toolCallsMap.values()),
                subAgentTabs,
                interactiveUi: currentUi(),
              });
            }

            const result = await executePrConfirmation({
              userId: session.user!.id,
              card: prCard,
              decision,
            });
            const answeredCard: PrConfirmationCard = { ...prCard, status: "submitted", result };
            continuationUi = answeredCard;
            if (decision === "approve") {
              toolCallsMap.set(execToolId, {
                id: execToolId,
                toolName: execLabel,
                status: result.outcome === "failed" ? "error" : "completed",
                icon: "git-pull-request",
                files: result.committedFiles,
                summary: result.message,
              });
            }

            // Persist the receipt right away so it survives a closed tab or aborted stream.
            await prisma.agentStudioMessage
              .update({
                where: { id: existingAssistantMessage.id },
                data: {
                  interactiveUi: JSON.stringify(answeredCard),
                  toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                },
              })
              .catch(() => {});

            sendEvent("tool_update", {
              toolCalls: toSseToolCalls(toolCallsMap.values()),
              subAgentTabs,
              interactiveUi: currentUi(),
            });

            // The receipt is saved and shown; a later model failure must not replace it with an error.
            producedOutput = true;
            rawMessages = buildRawConversationMessages(
              recentRows,
              buildPrContinuationPrompt(prCard, result)
            );
            if (req.signal.aborted) return;
          }

          const model = getVertexModel();
          const tools = getStudioTools({
            userId: session.user!.id,
            utcOffsetMinutes,
            onToolDelta: ({ toolCall, subAgentTab, interactiveUi }) => {
              producedOutput = true;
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
                // The full state below covers this update; record it so later appends start from it.
                encodeToolDelta(toolCall, subAgentTab);
                sendEvent("tool_update", {
                  toolCalls: toSseToolCalls(toolCallsMap.values()),
                  subAgentTabs,
                  interactiveUi: currentUi(),
                });
                return;
              }

              // Only what changed: new tab text as an append, a tool call only when it changed.
              const delta = encodeToolDelta(toolCall, subAgentTab);
              if (delta) sendEvent("tool_delta", delta);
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
18. apply_security_fix_pr: Prepares a security remediation Pull Request and shows an in-chat approval card. Nothing is written to GitHub until the user clicks Approve & Open PR; the server then re-checks live GitHub state and open PRs before pushing.
19. push_to_github_pr: Prepares real code changes / staged patches as a Pull Request and shows an in-chat approval card. The PR is opened only after the user clicks Approve & Open PR.
20. verify_code_in_sandbox: Executes candidate files in an isolated E2B cloud micro-VM to test for compiler or syntax errors before proposing diffs or opening a PR.

CRITICAL GROUNDING, PARALLEL EXECUTION & SAFETY RULES:
- E2B SANDBOX VERIFICATION & REPAIR: Proactively call \`verify_code_in_sandbox\` to test candidate code in E2B before proposing diffs or opening a PR. When an approved PR fails with sandbox diagnostics, read the error trace, repair the files, re-verify with \`verify_code_in_sandbox\`, and call \`push_to_github_pr\` to prepare a new approval card.
- PRE-CODE VULNERABILITY GATE & GUARDED FIX PUSH: Always respect the LIVE REPOSITORY VULNERABILITY SUMMARY above and run \`check_package_vulnerabilities\` FIRST before inspecting or modifying source code. Only call \`apply_security_fix_pr\` or \`push_to_github_pr\` when the user asks to fix or push. Both tools only show an approval card; the user's click decides, never you. After calling one, briefly describe the change, ask the user to approve or cancel on the card, and stop.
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
              abortSignal: req.signal,
              callbacks: {
                onThoughtDelta: (delta) => {
                  fullThoughtsText += delta;
                  sendEvent("thought_delta", { delta });
                },
                onTextDelta: (delta) => {
                  producedOutput = true;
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

          await finishTurn(fullAssistantText, sessionThoughts || fullThoughtsText);
        } catch {
          if (!req.signal.aborted && !isClosed) {
            if (producedOutput) {
              // Tabs and tool calls already streamed: save them and finish normally instead of wiping them.
              console.error("[Agent Studio Stream] Generation failed after output; saving what streamed.");
              await finishTurn("", fullThoughtsText);
            } else {
              console.error("[Agent Studio Stream] Generation failed.");
              sendEvent("error", { error: "An error occurred while generating a response. Please try again later." });
            }
          }
          safeClose();
        } finally {
          if (keepAliveTimer) clearInterval(keepAliveTimer);
          req.signal.removeEventListener("abort", onAbort);
        }

        /** Saves the assistant row (create, or update for continuations), then sends `done`. */
        async function finishTurn(assistantText: string, sessionThoughts: string): Promise<void> {
          const currentDuration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const totalDuration = baseDuration + currentDuration;
          const combinedThoughts = [baseThoughts, sessionThoughts.trim()].filter(Boolean).join("\n");

          // PR approvals keep the text written before the card and append the follow-up.
          const finalContent = prCard
            ? [baseContent, assistantText.trim()].filter(Boolean).join("\n\n")
            : assistantText;

          let finalAssistantMessageId = assistantMessageId;

          // A card created during this run wins; otherwise keep the answered card (receipt).
          const resolvedInteractiveUi: StudioInteractiveUi | null = activeInteractiveUi ?? continuationUi;

          // Unconditionally persist to PostgreSQL with safe catch (handles mid-stream deletion gracefully)
          try {
            if (isToolContinuation && existingAssistantMessage) {
              // Update the existing assistant message in PostgreSQL with submitted tool state
              finalAssistantMessageId = existingAssistantMessage.id;
              await prisma.agentStudioMessage.update({
                where: { id: existingAssistantMessage.id },
                data: {
                  content: finalContent,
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
                  conversationId: studioConversationId,
                  role: "assistant",
                  content: finalContent,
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
          } catch {
            console.warn("[Studio Stream] Failed to persist message (conversation may have been deleted).");
          }

          sendEvent("done", {
            conversationId: studioConversationId,
            assistantMessageId: finalAssistantMessageId,
            durationSeconds: totalDuration,
            thoughts: combinedThoughts,
            toolCalls: toSseToolCalls(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: redactInteractiveUiForClient(resolvedInteractiveUi),
          });

          safeClose();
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
  } catch {
    console.error("[Agent Studio Stream] Request setup failed.");
    return NextResponse.json(
      { error: "Failed to start Agent Studio stream" },
      { status: 500 }
    );
  }
}