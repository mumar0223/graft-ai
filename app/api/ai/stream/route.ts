import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { streamText } from "ai";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getOrchestratorTools } from "@/lib/ai/orchestrator";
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

    if (!prompt || typeof prompt !== "string") {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // 1. Find or create conversation
    let convId = existingConversationId;
    if (!convId) {
      const title = prompt.trim().slice(0, 36) + (prompt.length > 36 ? "..." : "");
      const created = await prisma.conversation.create({
        data: {
          userId: session.user.id,
          title,
          repositoryId: repositoryId || null,
        },
      });
      convId = created.id;
    } else {
      // Touch conversation updatedAt
      await prisma.conversation.update({
        where: { id: convId },
        data: { updatedAt: new Date() },
      });
    }

    // 2. Persist user message
    await prisma.chatMessage.create({
      data: {
        conversationId: convId,
        role: "user",
        content: prompt,
      },
    });

    // 3. Track active tool calls & sub-agent tabs
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    const encoder = new TextEncoder();

    const stream = new ReadableStream({
      async start(controller) {
        const sendEvent = (event: string, data: any) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };

        // Notify client of conversationId immediately
        sendEvent("conversation_init", { conversationId: convId });

        const startTime = Date.now();

        try {
          const model = getVertexModel();
          const tools = getOrchestratorTools({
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
Your mission is to guide developers in modernizing their codebase, resurrecting deprecated libraries, and verifying breaking changes.

You have access to specialized Sub-Agents as tools:
1. run_ast_deprecation_subagent: Deep AST syntax scans for deprecated Next.js / React 19 / Node.js APIs.
2. run_dependency_tracer_subagent: Upstream/downstream callers and breaking blast radius.
3. run_migration_synthesizer_subagent: Synthesizes pull request diffs and modernization recipes.
4. run_custom_subagent: On-demand dynamic deep-dives.

INSTRUCTIONS:
- Whenever the user asks about deprecations, dependencies, or upgrades, ALWAYS dispatch the appropriate sub-agent tools.
- Provide clear, direct, and structured GitHub Flavored Markdown answers.
- Cite exact file paths and line numbers.
- You can include LaTeX math with $ or $$ and Mermaid diagrams with \`\`\`mermaid.`;

          const result = streamText({
            model,
            system: systemPrompt,
            prompt,
            tools,
            temperature: 0.3,
          });

          let fullAssistantText = "";

          for await (const chunk of result.textStream) {
            fullAssistantText += chunk;
            sendEvent("text_delta", { delta: chunk });
          }

          const durationSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));

          // 4. Persist assistant message in PostgreSQL
          await prisma.chatMessage.create({
            data: {
              conversationId: convId,
              role: "assistant",
              content: fullAssistantText,
              thinking: JSON.stringify({ durationSeconds }),
              toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
              subAgentData: JSON.stringify(subAgentTabs),
            },
          });

          sendEvent("done", {
            conversationId: convId,
            durationSeconds,
            toolCalls: Array.from(toolCallsMap.values()),
            subAgentTabs,
          });

          controller.close();
        } catch (err: any) {
          sendEvent("error", { error: err.message || "AI stream error" });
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
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to start AI stream" }, { status: 500 });
  }
}
