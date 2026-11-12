import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { streamText, isStepCount } from "ai";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getOrchestratorTools } from "@/lib/ai/orchestrator";
import { buildRawConversationMessages } from "@/lib/ai/conversation-history";
import type { ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const {
      prompt,
      conversationId: existingConversationId,
      repositoryId,
      repoName = "Codebase",
    } = await req.json();

    if (!prompt || typeof prompt !== "string" || !prompt.trim()) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    const trimmedPrompt = prompt.trim();

    // 1. Find & verify ownership, or create conversation
    let convId = existingConversationId as string | undefined;
    if (convId) {
      const ownedConv = await prisma.conversation.findFirst({
        where: { id: convId, userId: session.user.id },
        select: { id: true },
      });
      if (!ownedConv) {
        return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
      }
      await prisma.conversation.update({
        where: { id: convId },
        data: { updatedAt: new Date() },
      });
    } else {
      const title = trimmedPrompt.slice(0, 36) + (trimmedPrompt.length > 36 ? "..." : "");
      const created = await prisma.conversation.create({
        data: {
          userId: session.user.id,
          title,
          repositoryId: repositoryId || null,
        },
      });
      convId = created.id;
    }

    // 2. Persist user message, then read raw last 15 messages (no compaction/summarization)
    await prisma.chatMessage.create({
      data: {
        conversationId: convId,
        role: "user",
        content: trimmedPrompt,
      },
    });

    const recentRows = await prisma.chatMessage.findMany({
      where: { conversationId: convId },
      orderBy: { createdAt: "desc" },
      take: 15,
      select: { role: true, content: true },
    });

    const rawMessages = buildRawConversationMessages(recentRows, trimmedPrompt);

    // 3. Track active tool calls & sub-agent tabs
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    let fullThoughtsText = "";
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data: unknown) => {
          if (req.signal.aborted) return;
          try {
            controller.enqueue(
              encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
            );
          } catch {
            // Stream closed by client
          }
        };

        // Notify client of conversationId immediately
        sendEvent("conversation_init", { conversationId: convId });

        const startTime = Date.now();

        try {
          const model = getVertexModel();
          const tools = getOrchestratorTools({
            userId: session.user!.id,
            repositoryId: repositoryId || undefined,
            repoName,
            onToolDelta: ({ toolCall, subAgentTab }) => {
              toolCallsMap.set(toolCall.id, toolCall);
              if (subAgentTab) {
                const existingIdx = subAgentTabs.findIndex((t) => t.id === subAgentTab.id);
                if (existingIdx >= 0) {
                  subAgentTabs[existingIdx] = subAgentTab;
                } else {
                  subAgentTabs.push(subAgentTab);
                }
              }

              sendEvent("tool_update", {
                toolCalls: Array.from(toolCallsMap.values()),
                subAgentTabs,
              });
            },
          });

          const systemPrompt = `You are the Head AI Archaeologist for the Graft Autonomous Modernization Engine.
You are inspecting the repository "${repoName}".
Your mission is to inspect the ACTUAL source code of this repository and assist developers accurately.

AVAILABLE CODEBASE TOOLS:
1. list_repo_files: Lists verified files in "${repoName}". Always inspect the tree or search before claiming file names or stack details.
2. search_code: Searches real file paths, symbols, and AST findings in the repository.
3. read_repo_file: Reads real GitHub file contents! Supports reading ONE file (\`path\`) or MULTIPLE files IN PARALLEL (\`paths: [...]\` or \`ranges: [...]\`). Large files (>450 lines) return lines 1-250 plus a symbol outline; pass \`startLine\`/\`endLine\` (max 350 lines) to read exact ranges cleanly.
4. run_ast_deprecation_subagent: Deep AST syntax scans backed by real source files & DB findings.
5. run_dependency_tracer_subagent: Upstream/downstream callers and breaking blast radius backed by verified graph edges & source files.
6. run_migration_synthesizer_subagent: Synthesizes verified pull request diffs grounded in real source files.
7. run_custom_subagent: On-demand grounded deep-dive dossier for a focused domain topic.
8. universal_codebase_web_search: Searches live framework/package documentation when verifying external APIs.
9. check_package_vulnerabilities: Checks repository dependencies against OSV.dev advisories, returns UPGRADE/DOWNGRADE target versions, and identifies whether code files need adaptation vs leaving as-is.

STRICT RULES FOR GROUNDING, PARALLEL INSPECTION & OUTPUT:
- PRE-CODE VULNERABILITY GATE: Whenever you are about to audit, check, migrate, or propose changes to repository code, ALWAYS invoke \`check_package_vulnerabilities\` FIRST (in parallel with \`list_repo_files\` / \`read_repo_file\`) before analyzing or modifying source files so vulnerable packages and Upgrade/Downgrade code-compatibility requirements are caught first.
- ALWAYS READ REAL FILES FIRST: Before diagnosing bugs or stating what libraries/AI SDKs/frameworks the repo uses, call \`list_repo_files\`, \`search_code\`, and/or \`read_repo_file\` (including \`package.json\` and target source files in parallel!).
- PARALLEL MULTI-FILE & SUB-AGENT EXECUTION: When inspecting multiple modules, pass multiple paths to \`read_repo_file({ paths: [...] })\` in a single call, or dispatch needed sub-agents in parallel.
- ZERO HALLUCINATION: Cite ONLY file paths, line numbers, package names, and code symbols directly observed from tool outputs. NEVER fabricate frameworks (such as Python, LangChain, Pydantic, or OpenAI v0) unless literally present in retrieved files.
- TABBED SUB-AGENT FLOW: Each sub-agent streams its detailed dossier into dedicated Swarm Tabs. When sub-agent tabs are produced, provide a crisp 2-4 sentence Executive Briefing below the tabs without duplicating sub-agent diffs or tables.
- FORMATTING: Use GitHub-Flavored Markdown tables (\`| Col | Col |\`), NEVER ASCII \`+---+\` box tables inside code blocks. Tag every code block with its language (e.g. \`\`\`ts, \`\`\`tsx, \`\`\`diff). In \`\`\`mermaid diagrams, quote labels with spaces or symbols (\`A["label"]\`). When plotting real numeric metrics, findings counts, or comparisons derived from inspected data, you may also emit an interactive \`\`\`chart JSON block (\`{ "chartType": "bar" | "line" | "area" | "pie", "title": "...", "data": [...] }\`).`;

          const result = streamText({
            model,
            system: systemPrompt,
            messages: rawMessages,
            tools,
            stopWhen: isStepCount(8),
            abortSignal: req.signal,
            temperature: 0.2,
          });

          let fullAssistantText = "";

          for await (const part of result.fullStream) {
            if (req.signal.aborted) break;
            const chunkPart = part as { type: string; textDelta?: string; text?: string };
            if (part.type === "reasoning-delta") {
              const delta = chunkPart.textDelta || chunkPart.text || "";
              if (delta) {
                fullThoughtsText += delta;
                sendEvent("thought_delta", { delta });
              }
            } else if (part.type === "text-delta") {
              const delta = chunkPart.textDelta || chunkPart.text || "";
              if (delta) {
                fullAssistantText += chunkSafe(delta);
                sendEvent("text_delta", { delta });
              }
            }
          }

          const durationSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));

          if (!req.signal.aborted) {
            // 4. Persist assistant message in PostgreSQL
            await prisma.chatMessage.create({
              data: {
                conversationId: convId,
                role: "assistant",
                content: fullAssistantText,
                thinking: JSON.stringify({
                  durationSeconds,
                  thoughts: fullThoughtsText.trim(),
                }),
                toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                subAgentData: JSON.stringify(subAgentTabs),
              },
            });

            sendEvent("done", {
              conversationId: convId,
              durationSeconds,
              thoughts: fullThoughtsText.trim(),
              toolCalls: Array.from(toolCallsMap.values()),
              subAgentTabs,
            });
          }

          controller.close();
        } catch (err) {
          console.error("[AI Sidebar Stream] Error:", err);
          sendEvent("error", { error: "An error occurred while analyzing the repository. Please try again later." });
          controller.close();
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
    console.error("[AI Sidebar Stream] Request setup error:", err);
    return NextResponse.json({ error: "Failed to start AI stream" }, { status: 500 });
  }
}

function chunkSafe(value: unknown): string {
  return typeof value === "string" ? value : "";
}
