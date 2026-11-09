"use client";

import * as React from "react";
import {
  ArrowUp,
  MessageSquare,
  Plus,
  Compass,
  Loader2,
  FileCode,
  Network,
  GitPullRequest,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import type { ChatMessageItem, ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";
import { ThinkingAccordion } from "./thinking-accordion";
import { SwarmTabs } from "./swarm-tabs";
import { ChatHistorySheet } from "./chat-history-sheet";
import { MarkdownRenderer } from "./markdown-renderer";

interface AiChatSidebarProps {
  repoName?: string;
  repositoryId?: string | null;
  isOpen: boolean;
  onToggleOpen: () => void;
  onFileReview?: (files: string[]) => void;
}

export function AiChatSidebar({
  repoName = "Codebase",
  repositoryId,
  isOpen,
  onToggleOpen,
  onFileReview,
}: AiChatSidebarProps) {
  const [messages, setMessages] = React.useState<ChatMessageItem[]>([]);
  const [inputText, setInputText] = React.useState("");
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);

  // Streaming assistant state
  const [currentAssistantText, setCurrentAssistantText] = React.useState("");
  const [currentToolCalls, setCurrentToolCalls] = React.useState<ToolCallItem[]>([]);
  const [currentSubAgentTabs, setCurrentSubAgentTabs] = React.useState<SubAgentResultTab[]>([]);

  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  // Initial load from URL search params without reload
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const chatId = params.get("chatId");
    if (chatId && chatId !== activeChatId) {
      loadChat(chatId);
    }
  }, []);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  React.useEffect(() => {
    scrollToBottom();
  }, [messages, currentAssistantText, currentToolCalls]);

  const updateUrlParam = (chatId: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (chatId) {
      url.searchParams.set("chatId", chatId);
    } else {
      url.searchParams.delete("chatId");
    }
    window.history.replaceState(null, "", url.toString());
  };

  const loadChat = async (id: string) => {
    try {
      const res = await fetch(`/api/ai/chats/${id}`);
      if (res.ok) {
        const data = await res.json();
        setMessages(data.conversation?.messages || []);
        setActiveChatId(id);
        updateUrlParam(id);
      }
    } catch {
      // ignore
    }
  };

  const handleNewChat = () => {
    setMessages([]);
    setActiveChatId(null);
    setCurrentAssistantText("");
    setCurrentToolCalls([]);
    setCurrentSubAgentTabs([]);
    updateUrlParam(null);
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isStreaming) return;

    setInputText("");

    // Add user message to UI immediately
    const userMessage: ChatMessageItem = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    setIsStreaming(true);
    setCurrentAssistantText("");
    setCurrentToolCalls([]);
    setCurrentSubAgentTabs([]);

    let accumulatedText = "";

    try {
      const res = await fetch("/api/ai/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: text,
          conversationId: activeChatId,
          repositoryId,
          repoName,
        }),
      });

      if (!res.ok || !res.body) {
        throw new Error("Failed to stream AI response");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n\n");
        buffer = lines.pop() || "";

        for (const block of lines) {
          const matchEvent = /^event: (.+)$/m.exec(block);
          const matchData = /^data: (.+)$/m.exec(block);

          if (!matchData) continue;
          const eventType = matchEvent ? matchEvent[1].trim() : "message";
          const data = JSON.parse(matchData[1]);

          if (eventType === "conversation_init") {
            if (!activeChatId) {
              setActiveChatId(data.conversationId);
              updateUrlParam(data.conversationId);
            }
          } else if (eventType === "text_delta") {
            accumulatedText += data.delta;
            setCurrentAssistantText(accumulatedText);
          } else if (eventType === "tool_update") {
            setCurrentToolCalls(data.toolCalls || []);
            setCurrentSubAgentTabs(data.subAgentTabs || []);

            // Broadcast reviewed files to map center stage
            const files = (data.toolCalls || [])
              .map((tc: any) => tc.args?.targetFiles || tc.args?.entryFile)
              .flat()
              .filter(Boolean);
            if (files.length > 0) onFileReview?.(files);
          } else if (eventType === "done") {
            const assistantMessage: ChatMessageItem = {
              id: `asst-${Date.now()}`,
              role: "assistant",
              content: accumulatedText,
              thinking: JSON.stringify({ durationSeconds: data.durationSeconds }),
              toolCalls: data.toolCalls,
              subAgentTabs: data.subAgentTabs,
              createdAt: new Date().toISOString(),
            };

            setMessages((prev) => [...prev, assistantMessage]);
            setCurrentAssistantText("");
            setCurrentToolCalls([]);
            setCurrentSubAgentTabs([]);
          }
        }
      }
    } catch (err: any) {
      console.error(err);
      if (accumulatedText) {
        const assistantMessage: ChatMessageItem = {
          id: `asst-${Date.now()}`,
          role: "assistant",
          content: accumulatedText,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
        setCurrentAssistantText("");
      }
    } finally {
      setIsStreaming(false);
    }
  };

  const starterChips = [
    { label: "Which files use deprecated APIs?", icon: FileCode },
    { label: "Trace the auth dependency chain", icon: Network },
    { label: "Synthesize Next.js 16 migration PR", icon: GitPullRequest },
  ];

  return (
    <>
      {/* CLOSED STATE: Sticking Edge Tab on right border */}
      {!isOpen && (
        <button
          type="button"
          onClick={onToggleOpen}
          className="cursor-pointer fixed right-0 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
          title="Open AI Archaeologist"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
        </button>
      )}

      {/* Main Right Sidebar Container */}
      <aside
        className={`border-l border-[#261829] bg-[#0E0812] h-full flex flex-col transition-all duration-300 relative select-none shrink-0 ${
          isOpen ? "w-[380px] min-w-[380px]" : "w-0 min-w-0 overflow-hidden border-l-0"
        }`}
      >
        {/* OPEN STATE: Sticking Edge Tab on left edge of sidebar */}
        {isOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            className="cursor-pointer absolute -left-5 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
            title="Collapse AI Archaeologist"
          >
            <ChevronRight className="h-3.5 w-3.5 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
          </button>
        )}

        {/* IN-SIDEBAR HISTORY SHEET: Overlay confined strictly inside the sidebar */}
        <ChatHistorySheet
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          activeChatId={activeChatId}
          onSelectChat={loadChat}
          onNewChat={handleNewChat}
        />

        {/* Top Header */}
        <div className="h-14 border-b border-[#261829] px-4 flex items-center justify-between shrink-0 bg-[#0E0812]/90 backdrop-blur">
          <div className="flex items-center gap-2 min-w-0">
            <span className="h-2 w-2 rounded-full bg-[#FF2A5F] shadow-[0_0_8px_#FF2A5F]" />
            <h2 className="text-xs font-bold text-white tracking-tight truncate">
              {repoName} Archaeologist
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsHistoryOpen(true)}
              className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1A0E1B] transition-colors"
              title="Conversation History"
            >
              <MessageSquare className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleNewChat}
              className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1A0E1B] transition-colors"
              title="New Conversation"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto px-4 py-4 flex flex-col space-y-4">
          {/* INITIAL CENTERED STATE (Empty Chat) */}
          {messages.length === 0 && !isStreaming ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center px-2 py-6 space-y-6">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_25px_rgba(255,42,95,0.35)]">
                <Compass className="h-6 w-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold tracking-tight text-white">
                  What codebase questions do you have?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans max-w-[280px]">
                  Autonomous AST deprecation scans, dependency blast radius, and migration PR synthesis.
                </p>
              </div>

              {/* Starter Chips */}
              <div className="space-y-2 w-full pt-2">
                {starterChips.map((chip, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => handleSendMessage(chip.label)}
                    className="w-full cursor-pointer p-2.5 rounded-xl border border-[#261829] bg-[#140D18] hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] transition-all text-left flex items-center gap-2.5 group"
                  >
                    <chip.icon className="h-3.5 w-3.5 text-zinc-500 group-hover:text-[#FF2A5F] transition-colors shrink-0" />
                    <span className="text-xs text-zinc-300 group-hover:text-white font-sans truncate">
                      {chip.label}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            /* CONVERSATION MESSAGE LIST */
            <div className="space-y-5">
              {messages.map((m) => {
                if (m.role === "user") {
                  return (
                    <div key={m.id} className="flex justify-end">
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed font-sans">
                        {m.content}
                      </div>
                    </div>
                  );
                }

                // AI Response (NO BOX, NO BORDER, FULL WIDTH)
                return (
                  <div key={m.id} className="w-full space-y-2">
                    {/* Thinking Accordion */}
                    <ThinkingAccordion
                      toolCalls={m.toolCalls}
                      completedDurationSeconds={
                        m.thinking ? JSON.parse(m.thinking)?.durationSeconds : undefined
                      }
                    />

                    {/* Multi-Agent Tabs & Markdown Content */}
                    <SwarmTabs
                      mainContent={m.content}
                      subAgentTabs={m.subAgentTabs}
                    />
                  </div>
                );
              })}

              {/* LIVE STREAMING ASSISTANT TURN */}
              {isStreaming && (
                <div className="w-full space-y-2">
                  <ThinkingAccordion
                    isStreaming={true}
                    toolCalls={currentToolCalls}
                  />

                  {currentSubAgentTabs.length > 1 ? (
                    <SwarmTabs
                      mainContent={currentAssistantText}
                      subAgentTabs={currentSubAgentTabs}
                    />
                  ) : (
                    <div className="text-xs text-zinc-200 leading-relaxed font-sans">
                      <MarkdownRenderer content={currentAssistantText} />
                      <span className="inline-block h-3 w-1.5 ml-1 bg-[#FF2A5F] animate-pulse" />
                    </div>
                  )}
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* BOTTOM INPUT BAR */}
        <div className="p-3 border-t border-[#261829] bg-[#0E0812]">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendMessage();
            }}
            className="relative flex items-center rounded-2xl border border-[#28192D] bg-[#140D18] focus-within:border-[#FF2A5F]/60 focus-within:ring-1 focus-within:ring-[#FF2A5F]/40 transition-colors"
          >
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask anything about the codebase..."
              disabled={isStreaming}
              className="w-full h-11 bg-transparent pl-4 pr-11 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
            />

            <button
              type="submit"
              disabled={!inputText.trim() || isStreaming}
              className="cursor-pointer absolute right-1.5 p-2 rounded-xl bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)] hover:bg-[#E11D48] transition-all disabled:opacity-30 disabled:hover:bg-[#FF2A5F]"
            >
              {isStreaming ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ArrowUp className="h-3.5 w-3.5" />
              )}
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
