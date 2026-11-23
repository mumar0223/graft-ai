import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runAutonomousStreamSession } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { getOrchestratorTools } from "@/lib/ai/orchestrator";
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
10. apply_security_fix_pr: Pushes a security remediation Pull Request after verifying live GitHub state (blocks duplicate pushes if already patched or an open security PR exists).
11. verify_code_in_sandbox: Executes candidate files in an isolated E2B cloud micro-VM to test for compiler or syntax errors before proposing changes or opening a PR.

STRICT RULES FOR GROUNDING, PARALLEL INSPECTION & OUTPUT:
- E2B SANDBOX VERIFICATION & REPAIR: Proactively call \`verify_code_in_sandbox\` to test candidate code in E2B before proposing diffs or opening a PR. When \`apply_security_fix_pr\` or \`push_to_github_pr\` returns compiler diagnostics, read the error trace, repair the files, re-verify with \`verify_code_in_sandbox\`, and re-push the working code.
- PRE-CODE VULNERABILITY GATE & GUARDED FIX PUSH: Always respect the LIVE SECURITY SUMMARY above and call \`check_package_vulnerabilities\` FIRST whenever auditing or modifying repository code. Only call \`apply_security_fix_pr({ userConfirmed: true })\` AFTER the user explicitly asks or confirms to push the security fix PR (if CVEs exist, inform the user cleanly and offer to apply & open the PR upon confirmation).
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

          const accumulatedThoughts = sessionThoughts || fullThoughtsText;
          const durationSeconds = Math.max(1, Math.round((Date.now() - startTime) / 1000));

          // Unconditionally persist to PostgreSQL with safe catch (handles mid-stream deletion gracefully)
          try {
            await prisma.chatMessage.create({
              data: {
                conversationId: convId,
                role: "assistant",
                content: fullAssistantText,
                thinking: JSON.stringify({
                  durationSeconds,
                  thoughts: accumulatedThoughts.trim(),
                }),
                toolCalls: JSON.stringify(Array.from(toolCallsMap.values())),
                subAgentData: JSON.stringify(subAgentTabs),
              },
            });
          } catch (persistErr) {
            console.warn("[AI Sidebar Stream] Failed to persist message (conversation may have been deleted):", persistErr);
          }

          sendEvent("done", {
            conversationId: convId,
            durationSeconds,
            thoughts: accumulatedThoughts.trim(),
            toolCalls: Array.from(toolCallsMap.values()),
            subAgentTabs,
          });

          safeClose();
        } catch (err) {
          if (!req.signal.aborted && !isClosed) {
            console.error("[AI Sidebar Stream] Error:", err);
            sendEvent("error", { error: "An error occurred while analyzing the repository. Please try again later." });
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
    console.error("[AI Sidebar Stream] Request setup error:", err);
    return NextResponse.json({ error: "Failed to start AI stream" }, { status: 500 });
  }
}

function chunkSafe(value: unknown): string {
  return typeof value === "string" ? value : "";
}
