import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { streamText, isStepCount } from "ai";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getStudioTools, type StudioInteractiveUi } from "@/lib/ai/studio-tools";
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

    if (!isToolContinuation && (!prompt || typeof prompt !== "string")) {
      return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
    }

    // Determine the actual model prompt
    const modelPrompt = isToolContinuation
      ? `[Tool Response] Target repository selected: "${toolResponse.selection.repoName}" (branch: "main"). Proceed directly with the autonomous inspection and modernization.`
      : prompt.trim();

    // 1. Find or create studio conversation
    let convId = existingConversationId;
    if (!convId) {
      const title = modelPrompt.slice(0, 36) + (modelPrompt.length > 36 ? "..." : "");
      const created = await prisma.agentStudioConversation.create({
        data: {
          userId: session.user.id,
          title,
        },
      });
      convId = created.id;
    } else {
      await prisma.agentStudioConversation.update({
        where: { id: convId },
        data: { updatedAt: new Date() },
      });
    }

    // 2. Persist user message ONLY when this is a real user prompt (NOT a tool continuation)
    if (!isToolContinuation) {
      await prisma.agentStudioMessage.create({
        data: {
          conversationId: convId,
          role: "user",
          content: prompt,
        },
      });
    }

    // 3. Track tool calls, sub-agent tabs, and interactive UI states
    const toolCallsMap = new Map<string, ToolCallItem>();
    const subAgentTabs: SubAgentResultTab[] = [];
    let activeInteractiveUi: StudioInteractiveUi | null = null;
    let fullThoughtsText = "";

    // Pre-populate if continuing an existing assistant message
    let baseDuration = 0;
    let baseThoughts = "";
    let existingAssistantMessage: any = null;

    if (isToolContinuation) {
      if (assistantMessageId) {
        existingAssistantMessage = await prisma.agentStudioMessage.findUnique({
          where: { id: assistantMessageId },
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
        const sendEvent = (event: string, data: any) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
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

          const systemPrompt = `You are the Lead Modernization Architect of the Graft Agent Studio.
You orchestrate specialized sub-agents and pipeline execution to inspect codebases, calculate breaking blast radii, synthesize PR recipes, and modernize legacy software.

AVAILABLE OPERATIONAL TOOLS:
1. ask_repository_selection: When the user asks to inspect, modernize, audit, or sweep a repository and has NOT specified which connected repository to target, or when multiple matches exist, you MUST call this tool. It renders an inline searchable dropdown in the chat with real-time health scores and locked default branch (main).
2. run_ast_deprecation_subagent: Dispatches the AST Deprecation Auditor. Analyzes syntax trees for deprecated Next.js / React 19 / Node.js APIs and generates diff blocks.
3. run_dependency_tracer_subagent: Dispatches the Dependency Graph Tracer. Analyzes caller-callee trees, blast radius, and Mermaid diagrams.
4. run_migration_synthesizer_subagent: Synthesizes automated PR patch recipes and package.json upgrades.
5. universal_codebase_web_search: Grounded web search across Exa and SerpApi for real migration docs and GitHub issues.
6. run_codebase_doctor: Audits codebase architecture, calculates 0-100% health score, and updates 3D map nodes.
7. run_pipeline_stage: Awakens ANY specific stage (1=Dependency Sentinel, 2=AST Deprecation Auditor, 3=Blast Radius Tracer, 4=Migration Synthesizer, 5=PR Dispatcher) or runs the full pipeline.
8. trigger_repository_sweep: Launches an autonomous 5-stage sweep across a repository.
9. set_repository_schedule: Configures automated nightly/weekly sweep timing.
10. get_staged_diffs: Retrieves pending deprecation findings and staged patches.
11. run_custom_subagent: Deep-dive custom codebase archaeologist for any domain topic.

CRITICAL PARALLEL EXECUTION & HEAD AI OUTPUT RULES:
- PARALLEL SUB-AGENT DISPATCH: When the user request involves multiple facets (e.g. audit syntax deprecations AND trace caller dependencies, or inspect multiple modules), invoke the required sub-agents (e.g. run_ast_deprecation_subagent and run_dependency_tracer_subagent) IN PARALLEL within the same step!
- DEDICATED STREAMING TABS: Each sub-agent automatically streams its findings token-by-token directly into its own dedicated Swarm Tab (<SwarmTabs>).
- CONCISE EXECUTIVE BRIEFING: After all sub-agents complete, deliver a high-level 2 to 4 sentence Executive Briefing summarizing key verdicts and next actions. This briefing is rendered directly below the tabs.
- ZERO DUPLICATION: Never repeat or duplicate the code diffs or large markdown tables that the sub-agents already produce in their tabs.
- CASUAL CHAT & DIRECT QUESTIONS: If the user sends a greeting (e.g. "hi", "hello") or asks a factual modernization question that doesn't need codebase inspection, DO NOT call any sub-agents or tool selectors! Reply directly and conversationally.`;

          const result = streamText({
            model,
            system: systemPrompt,
            prompt: modelPrompt,
            tools,
            stopWhen: isStepCount(5),
            temperature: 0.3,
          });

          let fullAssistantText = "";

          for await (const part of result.fullStream) {
            if (part.type === "reasoning-delta") {
              const delta = (part as any).textDelta || (part as any).text || "";
              if (delta) {
                fullThoughtsText += delta;
                sendEvent("thought_delta", { delta });
              }
            } else if (part.type === "text-delta") {
              const delta = (part as any).textDelta || (part as any).text || "";
              if (delta) {
                fullAssistantText += delta;
                sendEvent("text_delta", { delta });
              }
            }
          }

          const currentDuration = Math.max(1, Math.round((Date.now() - startTime) / 1000));
          const totalDuration = baseDuration + currentDuration;
          const combinedThoughts = [baseThoughts, fullThoughtsText.trim()].filter(Boolean).join("\n");

          let finalAssistantMessageId = assistantMessageId;

          // Preserve tool state: mark interactiveUi as submitted so reloading permanently displays the Markdown Detail Card
          let preservedInteractiveUi: any = null;
          if (existingAssistantMessage?.interactiveUi) {
            try {
              preservedInteractiveUi =
                typeof existingAssistantMessage.interactiveUi === "string"
                  ? JSON.parse(existingAssistantMessage.interactiveUi)
                  : existingAssistantMessage.interactiveUi;
            } catch {}
          }

          const resolvedInteractiveUi = toolResponse?.selection
            ? {
                type: preservedInteractiveUi?.type || "repo_selector",
                status: "submitted",
                selected: toolResponse.selection,
                data: preservedInteractiveUi?.data || undefined,
              }
            : activeInteractiveUi || preservedInteractiveUi || null;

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

          sendEvent("done", {
            conversationId: convId,
            assistantMessageId: finalAssistantMessageId,
            durationSeconds: totalDuration,
            thoughts: combinedThoughts,
            toolCalls: Array.from(toolCallsMap.values()),
            subAgentTabs,
            interactiveUi: resolvedInteractiveUi || null,
          });

          controller.close();
        } catch (err: any) {
          sendEvent("error", { error: err.message || "Agent Studio AI stream error" });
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
    return NextResponse.json(
      { error: err.message || "Failed to start Agent Studio stream" },
      { status: 500 }
    );
  }
}
