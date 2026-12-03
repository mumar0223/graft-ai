import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runAutonomousStreamSession } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getOrchestratorTools } from "@/lib/ai/orchestrator";
import { buildRawConversationMessages } from "@/lib/ai/conversation-history";
import { getPromptSecurityContextSnapshot } from "@/lib/security/vulnerability-advisor";
import {
  buildPrContinuationPrompt,
  executePrConfirmation,
  parsePrConfirmationCard,
} from "@/lib/ai/pr-confirmation";
import {
  isPrConfirmationToolResponse,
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
      repositoryId,
      repoName = "Codebase",
      toolResponse,
      assistantMessageId,
    } = body;

    // A PR approval click continues the same assistant bubble, like Agent Studio.
    const isPrConfirmation = isPrConfirmationToolResponse(toolResponse);

    if (!isPrConfirmation && (!prompt || typeof prompt !== "string" || !prompt.trim())) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }
    if (isPrConfirmation && (typeof existingConversationId !== "string" || typeof assistantMessageId !== "string")) {
      return NextResponse.json({ error: "Approval requires the conversation and message IDs." }, { status: 400 });
    }

    const trimmedPrompt = isPrConfirmation ? "" : prompt.trim();

    // 1. Every sidebar conversation belongs to one repository the caller owns.
    if (typeof repositoryId !== "string" || !repositoryId) {
      return NextResponse.json({ error: "repositoryId is required" }, { status: 400 });
    }
    const ownedRepo = await prisma.repository.findFirst({
      where: { id: repositoryId, userId: session.user.id },
      select: { id: true },
    });
    if (!ownedRepo) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    // Continue an existing conversation only inside its own repository, or create one.
    let convId = existingConversationId as string | undefined;
    if (convId) {
      const touched = await prisma.conversation.updateMany({
        where: { id: convId, userId: session.user.id, repositoryId: ownedRepo.id },
        data: { updatedAt: new Date() },
      });
      if (touched.count !== 1) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }
    } else {
      const title = trimmedPrompt.slice(0, 36) + (trimmedPrompt.length > 36 ? "..." : "");
      const created = await prisma.conversation.create({
        data: {
          userId: session.user.id,
          title,
          repositoryId: ownedRepo.id,
        },
        select: { id: true },
      });
      convId = created.id;
    }

    // 1b. PR approval: exact card match on an assistant message in this owned conversation.
    let existingAssistantMessage: Awaited<ReturnType<typeof prisma.chatMessage.findFirst>> = null;
    let prCard: PrConfirmationCard | null = null;
    let baseContent = "";
    let baseDuration = 0;
    let baseThoughts = "";
    if (isPrConfirmation) {
      existingAssistantMessage = await prisma.chatMessage.findFirst({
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
      const claimed = await prisma.chatMessage.updateMany({
        where: { id: existingAssistantMessage.id, interactiveUi: existingAssistantMessage.interactiveUi },
        data: { interactiveUi: JSON.stringify(processingCard) },
      });
      if (claimed.count !== 1) {
        return NextResponse.json({ error: "This approval card was already answered." }, { status: 409 });
      }
      prCard = processingCard;
      baseContent = (existingAssistantMessage.content || "").trimEnd();
      try {
        const th = existingAssistantMessage.thinking ? JSON.parse(existingAssistantMessage.thinking) : null;
        baseDuration = Number(th?.durationSeconds) || 0;
        baseThoughts = String(th?.thoughts || "");
      } catch {}
    }

    // 2. Persist user message (real prompts only), then read raw last 15 messages
    if (!isPrConfirmation) {
      await prisma.chatMessage.create({
        data: {
          conversationId: convId,
          role: "user",
          content: trimmedPrompt,
        },
      });
    }

    const recentRows = await prisma.chatMessage.findMany({
      where: { conversationId: convId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { role: true, content: true },
    });

    let rawMessages = isPrConfirmation ? [] : buildRawConversationMessages(recentRows, trimmedPrompt);

    // 3. Track active tool calls, sub-agent tabs, and the in-chat card
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    let activeInteractiveUi: PrConfirmationCard | null = null;
    let continuationUi: PrConfirmationCard | null = prCard;
    let fullThoughtsText = "";

    if (existingAssistantMessage) {
      try {
        const tcList = existingAssistantMessage.toolCalls ? JSON.parse(existingAssistantMessage.toolCalls) : [];
        if (Array.isArray(tcList)) {
          for (const tc of tcList as ToolCallItem[]) {
            // Drop the answered card's "awaiting approval" row.
            if (prCard && tc.id === prCard.toolId) continue;
            toolCallsMap.set(tc.id, tc);
          }
        }
      } catch {}
      try {
        const tabs = existingAssistantMessage.subAgentData ? JSON.parse(existingAssistantMessage.subAgentData) : [];
        if (Array.isArray(tabs)) subAgentTabs.push(...tabs);
      } catch {}
    }

    const encoder = new TextEncoder();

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
        const emitToolState = () =>
          sendEvent("tool_update", {
            toolCalls: toSseToolCalls(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: currentUi(),
          });

        // Notify client of conversationId (and the continued message) immediately
        sendEvent("conversation_init", {
          conversationId: convId,
          assistantMessageId: existingAssistantMessage?.id,
          baseDuration,
          baseThoughts,
          baseContent: prCard ? baseContent : undefined,
        });
        if (prCard) emitToolState();

        const startTime = Date.now();

        try {
          // 3b. Execute the user's decision before the model resumes.
          if (prCard && existingAssistantMessage) {
            const decision = toolResponse.decision as "approve" | "reject";
            const execToolId = `tool-pr-decision-${Date.now()}`;
            if (decision === "approve") {
              toolCallsMap.set(execToolId, {
                id: execToolId,
                toolName: "Security Fix PR",
                status: "calling",
                icon: "git-pull-request",
                summary: "Approved. Re-checking live GitHub state and running the sandbox gate...",
              });
              emitToolState();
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
                toolName: "Security Fix PR",
                status: result.outcome === "failed" ? "error" : "completed",
                icon: "git-pull-request",
                files: result.committedFiles,
                summary: result.message,
              });
            }
            // Persist the receipt immediately so it survives a closed tab.
            await prisma.chatMessage
              .update({
                where: { id: existingAssistantMessage.id },
                data: {
                  interactiveUi: JSON.stringify(answeredCard),
                  toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                },
              })
              .catch(() => {});
            emitToolState();
            rawMessages = buildRawConversationMessages(recentRows, buildPrContinuationPrompt(prCard, result));
            if (req.signal.aborted) return;
          }

          const model = getVertexModel();
          const tools = getOrchestratorTools({
            userId: session.user!.id,
            repositoryId: repositoryId || undefined,
            repoName,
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
                // The full state below covers this update; record it so later appends start from it.
                encodeToolDelta(toolCall, subAgentTab);
                emitToolState();
                return;
              }

              // Only what changed: new tab text as an append, a tool call only when it changed.
              const delta = encodeToolDelta(toolCall, subAgentTab);
              if (delta) sendEvent("tool_delta", delta);
            },
          });

          const securitySnapshotBlock = await getPromptSecurityContextSnapshot({
            userId: session.user!.id,
            repositoryId: repositoryId || undefined,
          });
          const systemPrompt = `You are the Head AI Archaeologist for the Graft Autonomous Modernization Engine.
You are inspecting the repository "${repoName}".
Your mission is to inspect the ACTUAL source code of this repository and assist developers accurately.

LIVE SECURITY & VULNERABILITY SUMMARY (AUTO-LOADED):
${securitySnapshotBlock}

AVAILABLE CODEBASE TOOLS:
1. list_repo_files: Lists verified files in "${repoName}". Always inspect the tree or search before claiming file names or stack details.
2. search_code: Searches real file paths, symbols, and AST findings in the repository.
3. read_repo_file: Reads real GitHub file contents! Supports reading ONE file (\`path\`) or MULTIPLE files IN PARALLEL (\`paths: [...]\` or \`ranges: [...]\`). Large files (>450 lines) return lines 1-250 plus a symbol outline; pass \`startLine\`/\`endLine\` (max 350 lines) to read exact ranges cleanly.
4. run_ast_deprecation_subagent: Deep AST syntax scans backed by real source files & DB findings.
5. run_dependency_tracer_subagent: Upstream/downstream callers and breaking blast radius backed by verified graph edges & source files.
6. run_migration_synthesizer_subagent: Synthesizes verified pull request diffs grounded in real source files.
7. run_custom_subagent: On-demand grounded deep-dive dossier for a focused domain topic.
8. universal_codebase_web_search: Searches live framework documentation or breaking security news (\`mode: "news" | "docs" | "code" | "general"\`).
9. check_package_vulnerabilities: Checks repository dependencies against OSV.dev & security news, returns vulnerable versions to avoid, UPGRADE/DOWNGRADE targets, code compatibility verdict, and separated \`newsArticles\` (with thumbnails, max 5) + \`advisoryCards\` (max 5).
10. apply_security_fix_pr: Prepares a security remediation Pull Request and shows an in-chat approval card. Nothing is written to GitHub until the user clicks Approve & Open PR; the server then re-checks live GitHub state (no duplicate PRs if already patched or a security PR is open).
11. verify_code_in_sandbox: Executes candidate files in an isolated E2B cloud micro-VM to test for compiler or syntax errors before proposing changes or opening a PR.

STRICT RULES FOR GROUNDING, PARALLEL INSPECTION & OUTPUT:
- E2B SANDBOX VERIFICATION & REPAIR: Proactively call \`verify_code_in_sandbox\` to test candidate code in E2B before proposing diffs or opening a PR. When an approved security PR fails with sandbox diagnostics, read the error trace and explain the fix. General code pushes happen in Agent Studio, not in this sidebar.
- PRE-CODE VULNERABILITY GATE & GUARDED FIX PUSH: Always respect the LIVE SECURITY SUMMARY above and call \`check_package_vulnerabilities\` FIRST whenever auditing or modifying repository code. Only call \`apply_security_fix_pr\` when the user asks to fix or push the vulnerabilities. It only shows an approval card; the user's click decides, never you. After calling it, briefly describe the change, ask the user to approve or cancel on the card, and stop.
- SECURITY NEWS (MAX 5 WITH IMAGES) & ADVISORIES (MAX 5): Whenever \`check_package_vulnerabilities\` finds vulnerable packages OR the user asks about security news, advisories, CVEs, or library versions to avoid (use \`universal_codebase_web_search({ query, mode: "news" })\` if not repo-scoped), output BOTH:
  1. A GFM table (\`| Library | Avoid Versions | Safe Target | Action | Code Impact |\`), AND
  2. A clickable \`\`\`news-cards JSON block populated STRICTLY with real URLs & image URLs returned by the tools (at most 5 \`"cardType": "NEWS"\` items with \`imageUrl\`/\`thumbnailUrl\` + 5 \`"cardType": "RELEASE_ADVISORY"\` items: \`{ "items": [{ "cardType": "NEWS"|"RELEASE_ADVISORY", "packageName": "...", "title": "...", "severity": "CRITICAL|HIGH|MODERATE|NEWS", "avoidVersions": "...", "action": "UPGRADE|DOWNGRADE", "recommendedVersion": "...", "summary": "...", "source": "...", "publishedAt": "...", "imageUrl": "https://...", "thumbnailUrl": "https://...", "url": "https://..." }] }\`). NEVER fabricate URLs or images.
- ALWAYS READ REAL FILES FIRST: Before diagnosing bugs or stating what libraries/AI SDKs/frameworks the repo uses, call \`list_repo_files\`, \`search_code\`, and/or \`read_repo_file\` (including \`package.json\` and target source files in parallel!).
- PARALLEL MULTI-FILE & SUB-AGENT EXECUTION: When inspecting multiple modules, pass multiple paths to \`read_repo_file({ paths: [...] })\` in a single call, or dispatch needed sub-agents in parallel.
- ZERO HALLUCINATION: Cite ONLY file paths, line numbers, package names, and code symbols directly observed from tool outputs. NEVER fabricate frameworks (such as Python, LangChain, Pydantic, or OpenAI v0) unless literally present in retrieved files.
- TABBED SUB-AGENT FLOW: Each sub-agent streams its detailed dossier into dedicated Swarm Tabs. When sub-agent tabs are produced, provide a crisp 2-4 sentence Executive Briefing below the tabs without duplicating sub-agent diffs or tables.
- FORMATTING: Use GitHub-Flavored Markdown tables (\`| Col | Col |\`), NEVER ASCII \`+---+\` box tables inside code blocks. Tag every code block with its language (e.g. \`\`\`ts, \`\`\`tsx, \`\`\`diff). In \`\`\`mermaid diagrams, quote labels with spaces or symbols (\`A["label"]\`). When plotting real numeric metrics, findings counts, or comparisons derived from inspected data, you may also emit an interactive \`\`\`chart JSON block (\`{ "chartType": "bar" | "line" | "area" | "pie", "title": "...", "data": [...] }\`).`;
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
                  sendEvent("text_delta", { delta });
                },
              },
              options: {
                maxRounds: 5,
                maxStepsPerRound: 10,
                temperature: 0.2,
                rolePromptContext: "codebase investigation and vulnerability remediation",
              },
            });

          const accumulatedThoughts = [baseThoughts, (sessionThoughts || fullThoughtsText).trim()]
            .filter(Boolean)
            .join("\n");
          const durationSeconds = baseDuration + Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const finalContent = prCard
            ? [baseContent, fullAssistantText.trim()].filter(Boolean).join("\n\n")
            : fullAssistantText;
          const resolvedUi = activeInteractiveUi ?? continuationUi;

          // Unconditionally persist to PostgreSQL with safe catch (handles mid-stream deletion gracefully)
          let finalAssistantMessageId: string | undefined = existingAssistantMessage?.id;
          try {
            const data = {
              content: finalContent,
              thinking: JSON.stringify({ durationSeconds, thoughts: accumulatedThoughts }),
              toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
              subAgentData: JSON.stringify(subAgentTabs),
              interactiveUi: resolvedUi ? JSON.stringify(resolvedUi) : null,
            };
            if (existingAssistantMessage) {
              await prisma.chatMessage.update({ where: { id: existingAssistantMessage.id }, data });
            } else {
              const created = await prisma.chatMessage.create({
                data: { conversationId: convId, role: "assistant", ...data },
              });
              finalAssistantMessageId = created.id;
            }
          } catch {
            console.warn("[AI Sidebar Stream] Failed to persist message (conversation may have been deleted).");
          }

          sendEvent("done", {
            conversationId: convId,
            assistantMessageId: finalAssistantMessageId,
            durationSeconds,
            thoughts: accumulatedThoughts,
            toolCalls: toSseToolCalls(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: redactInteractiveUiForClient(resolvedUi),
          });

          safeClose();
        } catch {
          if (!req.signal.aborted && !isClosed) {
            console.error("[AI Sidebar Stream] Generation failed.");
            sendEvent("error", { error: "An error occurred while analyzing the repository. Please try again later." });
          }
          safeClose();
        } finally {
          if (keepAliveTimer) clearInterval(keepAliveTimer);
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
  } catch {
    console.error("[AI Sidebar Stream] Request setup failed.");
    return NextResponse.json({ error: "Failed to start AI stream" }, { status: 500 });
  }
}