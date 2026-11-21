"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowUp,
  ArrowDown,
  MessageSquare,
  Plus,
  Compass,
  Loader2,
  FileCode,
  Network,
  GitPullRequest,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  AlertCircle,
} from "lucide-react";
import type { ChatMessageItem, ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";
import { ThinkingAccordion } from "./thinking-accordion";
import { SwarmTabs } from "./swarm-tabs";
import { ChatHistorySheet } from "./chat-history-sheet";
import { CopyMessageButton, SpeakMessageButton } from "./message-actions";
import { normalizeInspectedFiles } from "@/lib/ai/tab-streamer";

interface AiChatSidebarProps {
  repoName?: string;
  repositoryId?: string | null;
  initialChatId?: string | null;
  isOpen: boolean;
  onToggleOpen: () => void;
  onFileReview?: (files: string[]) => void;
}

interface SidebarMessageItem extends ChatMessageItem {
  isError?: boolean;
  error?: string;
}

function nextSidebarMsgId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

function parseThinkingDuration(thinking?: string | null): number | undefined {
  if (!thinking) return undefined;
  try {
    const parsed = typeof thinking === "string" ? JSON.parse(thinking) : thinking;
    const duration = Number(parsed?.durationSeconds);
    return Number.isFinite(duration) && duration > 0 ? duration : undefined;
  } catch {
    return undefined;
  }
}

function extractInspectedFilesFromToolCalls(toolCalls: ToolCallItem[]): string[] {
  const candidates: Array<string | undefined | null> = [];
  for (const tc of toolCalls) {
    if (Array.isArray(tc.files)) {
      candidates.push(...tc.files);
    }
    const args = tc.args;
    if (args && typeof args === "object") {
      if (typeof args.path === "string") candidates.push(args.path);
      if (Array.isArray(args.paths)) candidates.push(...args.paths);
      if (Array.isArray(args.targetFiles)) candidates.push(...args.targetFiles);
      if (typeof args.entryFile === "string") candidates.push(args.entryFile);
      if (Array.isArray(args.filesToMigrate)) candidates.push(...args.filesToMigrate);
      if (Array.isArray(args.ranges)) {
        for (const r of args.ranges) {
          if (typeof r?.path === "string") candidates.push(r.path);
        }
      }
    }
  }
  return normalizeInspectedFiles(candidates);
}

export function AiChatSidebar({
  repoName = "Codebase",
  repositoryId,
  initialChatId = null,
  isOpen,
  onToggleOpen,
  onFileReview,
}: AiChatSidebarProps) {
  const searchParams = useSearchParams();
  const urlChatId = searchParams.get("chatId") || initialChatId || null;

  const [messages, setMessages] = React.useState<SidebarMessageItem[]>([]);
  const [inputText, setInputText] = React.useState("");
  const [isStreaming, setIsStreaming] = React.useState(false);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(urlChatId);
  const [isLoadingChat, setIsLoadingChat] = React.useState(Boolean(urlChatId));
  const [chatError, setChatError] = React.useState<"not_found" | "failed" | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [speakingMessageId, setSpeakingMessageId] = React.useState<string | null>(null);

  // Streaming assistant state
  const [currentAssistantText, setCurrentAssistantText] = React.useState("");
  const [currentToolCalls, setCurrentToolCalls] = React.useState<ToolCallItem[]>([]);
  const [currentSubAgentTabs, setCurrentSubAgentTabs] = React.useState<SubAgentResultTab[]>([]);

  const scrollViewportRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const showScrollBottomRef = React.useRef(false);
  const loadSeqRef = React.useRef(0);
  const loadedTargetRef = React.useRef<string | null>(null);
  const hasMountedRef = React.useRef(false);
  const onFileReviewRef = React.useRef(onFileReview);
  onFileReviewRef.current = onFileReview;

  const updateUrlParam = React.useCallback((chatId: string | null) => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    if (chatId) {
      url.searchParams.set("chatId", chatId);
    } else {
      url.searchParams.delete("chatId");
    }
    window.history.replaceState(null, "", url.toString());
  }, []);

  const loadChat = React.useCallback(
    async (id: string) => {
      const seq = ++loadSeqRef.current;
      loadedTargetRef.current = id;
      try {
        setIsLoadingChat(true);
        setChatError(null);
        setActiveChatId(id);
        updateUrlParam(id);

        const res = await fetch(`/api/ai/chats/${id}`);
        // Strict sequence & URL check: drop stale responses if user moved away
        if (loadSeqRef.current !== seq) return;
        const currentParam = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("chatId")
          : null;
        if (currentParam !== id) {
          // URL is no longer this chatId (e.g. user switched to New Conversation or another chat) -> drop!
          return;
        }

        if (res.status === 404) {
          setChatError("not_found");
          setMessages([]);
          setActiveChatId(id);
          return;
        }
        if (!res.ok) {
          setChatError("failed");
          setMessages([]);
          setActiveChatId(id);
          return;
        }

        const data = await res.json();
        if (loadSeqRef.current !== seq) return;
        if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("chatId") !== id) return;

        const loaded: SidebarMessageItem[] = data.conversation?.messages || [];
        setMessages(loaded);
        setChatError(null);
        onFileReviewRef.current?.([]);
      } catch (err) {
        if (loadSeqRef.current !== seq) return;
        console.warn("Failed to load chat:", err);
        setChatError("failed");
        setMessages([]);
      } finally {
        if (loadSeqRef.current === seq) {
          setIsLoadingChat(false);
        }
      }
    },
    [updateUrlParam]
  );

  const handleNewChat = React.useCallback(() => {
    loadSeqRef.current++;
    loadedTargetRef.current = null;
    setMessages([]);
    setActiveChatId(null);
    setChatError(null);
    setIsLoadingChat(false);
    setCurrentAssistantText("");
    setCurrentToolCalls([]);
    setCurrentSubAgentTabs([]);
    onFileReviewRef.current?.([]);
    updateUrlParam(null);
  }, [updateUrlParam]);

  // Reactively sync with URL ?chatId=
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const currentParam = searchParams.get("chatId");
    // Fall back to initialChatId strictly on initial mount only
    const targetId = currentParam || (!hasMountedRef.current ? initialChatId : null) || null;
    hasMountedRef.current = true;

    if (targetId) {
      if (targetId !== loadedTargetRef.current) {
        loadChat(targetId);
      }
    } else if (loadedTargetRef.current !== null || activeChatId !== null) {
      handleNewChat();
    }
  }, [searchParams, initialChatId, loadChat, handleNewChat]);

  // Clean up speech synthesis on unmount
  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Auto-grow multiline textarea
  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 160)}px`;
    }
  }, [inputText]);

  const handleToggleSpeak = (msgId: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speakingMessageId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    const cleanText = text
      .replace(/[\#\*\`\$\_\[\]\(\)]/g, "")
      .replace(/\n+/g, " ")
      .trim();

    if (!cleanText) return;

    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.onend = () => setSpeakingMessageId(null);
    utterance.onerror = () => setSpeakingMessageId(null);

    setSpeakingMessageId(msgId);
    window.speechSynthesis.speak(utterance);
  };

  const scrollToBottom = () => {
    if (!scrollViewportRef.current) return;
    scrollViewportRef.current.scrollTo({
      top: scrollViewportRef.current.scrollHeight,
      behavior: "smooth",
    });
    showScrollBottomRef.current = false;
    setShowScrollBottom(false);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isFar = target.scrollHeight - target.scrollTop - target.clientHeight > 100;
    showScrollBottomRef.current = isFar;
    setShowScrollBottom((prev) => (prev !== isFar ? isFar : prev));
  };

  // Pre-paint local scroll lock (prevents parent layout shift)
  React.useLayoutEffect(() => {
    if (scrollViewportRef.current && messages.length > 0) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages.length, activeChatId]);

  React.useEffect(() => {
    if (
      !showScrollBottomRef.current &&
      scrollViewportRef.current &&
      (currentAssistantText || currentToolCalls.length > 0 || currentSubAgentTabs.length > 0)
    ) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [currentAssistantText, currentToolCalls, currentSubAgentTabs]);

  const streamAssistantTurn = async (text: string) => {
    setIsStreaming(true);
    setCurrentAssistantText("");
    setCurrentToolCalls([]);
    setCurrentSubAgentTabs([]);
    onFileReviewRef.current?.([]);

    let accumulatedText = "";
    let latestToolCalls: ToolCallItem[] = [];
    let latestSubAgentTabs: SubAgentResultTab[] = [];
    let receivedDone = false;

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
        throw new Error("Stream unavailable");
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
            if (!activeChatId && data.conversationId) {
              setActiveChatId(data.conversationId);
              updateUrlParam(data.conversationId);
            }
          } else if (eventType === "text_delta") {
            accumulatedText += data.delta || "";
            setCurrentAssistantText(accumulatedText);
          } else if (eventType === "tool_update") {
            latestToolCalls = data.toolCalls || [];
            latestSubAgentTabs = data.subAgentTabs || [];
            setCurrentToolCalls(latestToolCalls);
            setCurrentSubAgentTabs(latestSubAgentTabs);

            const files = extractInspectedFilesFromToolCalls(latestToolCalls);
            if (files.length > 0) {
              onFileReview?.(files);
            }
          } else if (eventType === "error") {
            throw new Error(data.error || "An error occurred. Please try again later.");
          } else if (eventType === "done") {
            receivedDone = true;
            // Completion reached: restore 3D architecture graph selection back to normal
            onFileReview?.([]);

            const assistantMessage: SidebarMessageItem = {
              id: nextSidebarMsgId("asst"),
              role: "assistant",
              content: accumulatedText,
              thinking: JSON.stringify({
                durationSeconds: data.durationSeconds,
                thoughts: data.thoughts,
              }),
              toolCalls: data.toolCalls || latestToolCalls,
              subAgentTabs: data.subAgentTabs || latestSubAgentTabs,
              createdAt: new Date().toISOString(),
            };

            setMessages((prev) => [...prev, assistantMessage]);
            setCurrentAssistantText("");
            setCurrentToolCalls([]);
            setCurrentSubAgentTabs([]);
          }
        }
      }

      if (!receivedDone && (accumulatedText || latestSubAgentTabs.length > 0 || latestToolCalls.length > 0)) {
        const assistantMessage: SidebarMessageItem = {
          id: nextSidebarMsgId("asst"),
          role: "assistant",
          content: accumulatedText,
          toolCalls: latestToolCalls,
          subAgentTabs: latestSubAgentTabs,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, assistantMessage]);
        setCurrentAssistantText("");
        setCurrentToolCalls([]);
        setCurrentSubAgentTabs([]);
      }
    } catch {
      if (accumulatedText) {
        const partialMsg: SidebarMessageItem = {
          id: nextSidebarMsgId("asst"),
          role: "assistant",
          content: accumulatedText,
          toolCalls: latestToolCalls,
          subAgentTabs: latestSubAgentTabs,
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, partialMsg]);
      } else {
        const errMsg: SidebarMessageItem = {
          id: nextSidebarMsgId("err"),
          role: "assistant",
          content: "",
          isError: true,
          error: "Something went wrong. Please try again later.",
          createdAt: new Date().toISOString(),
        };
        setMessages((prev) => [...prev, errMsg]);
      }
      setCurrentAssistantText("");
      setCurrentToolCalls([]);
      setCurrentSubAgentTabs([]);
    } finally {
      setIsStreaming(false);
      onFileReviewRef.current?.([]);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isStreaming) return;

    setInputText("");
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    const userMessage: SidebarMessageItem = {
      id: nextSidebarMsgId("usr"),
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMessage]);
    await streamAssistantTurn(text);
  };

  const handleRetry = async (errorMsgId: string) => {
    if (isStreaming) return;
    const idx = messages.findIndex((m) => m.id === errorMsgId);
    if (idx <= 0) return;

    let precedingPrompt = "";
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === "user" && messages[i].content.trim()) {
        precedingPrompt = messages[i].content;
        break;
      }
    }
    if (!precedingPrompt) return;

    setMessages((prev) => prev.filter((m) => m.id !== errorMsgId));
    await streamAssistantTurn(precedingPrompt);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isStreaming) {
        handleSendMessage();
      }
    }
  };

  const starterChips = [
    { label: "Which files use deprecated APIs?", icon: FileCode },
    { label: "Trace the auth dependency chain", icon: Network },
    { label: "Synthesize Next.js 16 migration PR", icon: GitPullRequest },
  ];

  const isNewChatView =
    !activeChatId &&
    !isLoadingChat &&
    !chatError &&
    messages.length === 0 &&
    !isStreaming;

  return (
    <>
      {/* CLOSED STATE: Sticking Edge Tab on right border */}
      {!isOpen && (
        <button
          type="button"
          onClick={onToggleOpen}
          className="cursor-pointer select-none fixed right-0 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
          title="Open AI Archaeologist"
        >
          <ChevronLeft className="h-3.5 w-3.5 text-[#FF2A5F] group-hover:scale-110 transition-transform" />
        </button>
      )}

      {/* Main Right Sidebar Container — text selectable throughout chat content */}
      <aside
        className={`border-l border-[#261829] bg-[#0E0812] h-full flex flex-col transition-all duration-300 relative shrink-0 ${
          isOpen ? "w-[410px] min-w-[410px]" : "w-0 min-w-0 overflow-hidden border-l-0"
        }`}
      >
        {/* OPEN STATE: Sticking Edge Tab on left edge of sidebar */}
        {isOpen && (
          <button
            type="button"
            onClick={onToggleOpen}
            className="cursor-pointer select-none absolute -left-5 top-1/2 -translate-y-1/2 z-30 h-14 w-5 rounded-l-lg border border-r-0 border-[#28192D] bg-[#140D18] flex items-center justify-center text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 hover:bg-[#1A0E1B] shadow-[0_0_15px_rgba(0,0,0,0.7)] transition-all group"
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
          onSelectChat={(id) => {
            loadedTargetRef.current = id;
            loadChat(id);
          }}
          onNewChat={handleNewChat}
        />

        {/* Top Header */}
        <div className="h-14 border-b border-[#261829] px-4 flex items-center justify-between shrink-0 bg-[#0E0812]/90 backdrop-blur select-none">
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

        {/* Scrollable Content + Floating Overlay Input Container */}
        <div className="relative flex-1 min-h-0">
          {/* Scrollable Content Viewport (keeps 100% height while input expands cleanly above) */}
          <div
            ref={scrollViewportRef}
            onScroll={handleScroll}
            className="h-full overflow-y-auto px-4 pt-4 pb-28 flex flex-col space-y-4 select-text"
          >
          {/* LOADER, ERROR, OR INITIAL CENTERED STATE (Empty Chat) */}
          {chatError ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in duration-200">
              <div className="max-w-[280px] w-full p-5 rounded-2xl border border-[#28192D] bg-[#140D18]/90 backdrop-blur-xl shadow-2xl flex flex-col items-center space-y-3.5">
                <div className="h-10 w-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                  <AlertCircle className="h-5 w-5" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-xs font-semibold text-white">Could not load conversation</h3>
                  <p className="text-[11px] text-zinc-400">
                    {chatError === "not_found"
                      ? "This session was not found or has been deleted."
                      : "Failed to load chat messages."}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1 w-full">
                  {activeChatId && (
                    <button
                      type="button"
                      onClick={() => loadChat(activeChatId)}
                      className="flex-1 py-1.5 px-2.5 rounded-lg border border-[#28192D] bg-[#1A0E1B] hover:bg-[#251528] text-xs text-zinc-300 font-medium transition-colors cursor-pointer"
                    >
                      Try again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNewChat}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-[#FF2A5F] hover:bg-[#E11D48] text-xs text-white font-medium shadow-[0_0_12px_rgba(255,42,95,0.35)] transition-all cursor-pointer"
                  >
                    New Chat
                  </button>
                </div>
              </div>
            </div>
          ) : isLoadingChat ? (
            /* CENTER LOADER WHILE FETCHING CHAT - EXACTLY LIKE AI STUDIO */
            <div className="flex-1 flex flex-col items-center justify-center py-24 select-none animate-in fade-in duration-150">
              <Loader2 className="h-6 w-6 text-[#FF2A5F] animate-spin mb-3" />
              <span className="text-xs text-zinc-400 font-mono">Loading conversation...</span>
            </div>
          ) : isNewChatView ? (
            /* INITIAL CENTERED STATE (Empty Chat) */
            <div className="flex-1 flex flex-col items-center justify-center text-center px-2 py-6 space-y-6 select-none">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_25px_rgba(255,42,95,0.35)]">
                <Compass className="h-6 w-6" />
              </div>

              <div className="space-y-1.5">
                <h3 className="text-base font-extrabold tracking-tight text-white">
                  What codebase questions do you have?
                </h3>
                <p className="text-xs text-zinc-400 leading-relaxed font-sans max-w-[290px]">
                  Live source inspection, AST deprecation scans, dependency blast radius, and migration PR synthesis.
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
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed font-sans select-text">
                        <p className="whitespace-pre-wrap">{m.content}</p>
                      </div>
                    </div>
                  );
                }

                if (m.isError) {
                  return (
                    <div
                      key={m.id}
                      className="w-full rounded-2xl border border-rose-900/60 bg-rose-950/20 px-3.5 py-2.5 flex items-center justify-between gap-2.5 shadow-lg select-none animate-in fade-in duration-150"
                    >
                      <span className="text-xs text-rose-400 font-sans">
                        {m.error || "Something went wrong. Please try again later."}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRetry(m.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/15 text-white text-[11px] font-medium transition-all cursor-pointer shrink-0"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    </div>
                  );
                }

                const hasSwarmOrText =
                  Boolean(m.content?.trim()) ||
                  Boolean(m.subAgentTabs && m.subAgentTabs.length > 0);

                return (
                  <div key={m.id} className="w-full space-y-2.5 select-text">
                    <ThinkingAccordion
                      toolCalls={m.toolCalls}
                      completedDurationSeconds={parseThinkingDuration(m.thinking)}
                    />

                    {hasSwarmOrText && (
                      <SwarmTabs
                        mainContent={m.content || ""}
                        subAgentTabs={m.subAgentTabs || []}
                        isStreaming={false}
                      />
                    )}

                    {m.content?.trim()?.length > 0 && (
                      <div className="mt-1 flex items-center gap-1 text-zinc-400 select-none">
                        <CopyMessageButton text={m.content} compact />
                        <SpeakMessageButton
                          compact
                          isSpeaking={speakingMessageId === m.id}
                          onToggle={() => handleToggleSpeak(m.id, m.content)}
                        />
                      </div>
                    )}
                  </div>
                );
              })}

              {/* LIVE STREAMING ASSISTANT TURN (Unified SwarmTabs matching Agent Studio) */}
              {isStreaming && (
                <div className="w-full space-y-2.5 select-text animate-in fade-in duration-150">
                  <ThinkingAccordion
                    isStreaming={true}
                    toolCalls={currentToolCalls}
                  />

                  {(currentSubAgentTabs.length > 0 ||
                    currentAssistantText.trim().length > 0) && (
                    <SwarmTabs
                      mainContent={currentAssistantText}
                      subAgentTabs={currentSubAgentTabs}
                      isStreaming={true}
                    />
                  )}
                </div>
              )}
            </div>
          )}
          </div>

          {/* FLOATING OVERLAY INPUT BAR (Matches Agent Studio — expands upward cleanly without shrinking chat viewport) */}
          <div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none pt-6 pb-3 px-3 bg-gradient-to-t from-[#0E0812] via-[#0E0812]/90 to-transparent select-none">
            {showScrollBottom && (
              <button
                type="button"
                onClick={scrollToBottom}
                title="Scroll to bottom"
                className="pointer-events-auto absolute -top-5 left-1/2 -translate-x-1/2 z-30 h-8 w-8 rounded-full bg-[#140D18]/95 backdrop-blur-md border border-[#28192D] shadow-lg flex items-center justify-center text-white hover:border-[#FF2A5F]/50 hover:bg-[#1F0E20] transition-all cursor-pointer"
              >
                <ArrowDown className="h-4 w-4" />
              </button>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="pointer-events-auto relative flex items-end rounded-2xl border border-[#28192D] bg-[#140D18]/95 backdrop-blur-xl shadow-2xl focus-within:border-[#FF2A5F]/60 focus-within:ring-1 focus-within:ring-[#FF2A5F]/40 transition-colors px-3 py-2 gap-2"
            >
              <textarea
                ref={textareaRef}
                rows={1}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything about the codebase..."
                className="flex-1 max-h-[160px] overflow-y-auto resize-none bg-transparent py-1 text-xs text-white placeholder:text-zinc-500 focus:outline-none leading-relaxed font-sans"
              />

              <button
                type="submit"
                disabled={!inputText.trim() || isStreaming || isLoadingChat}
                className="cursor-pointer shrink-0 h-8 w-8 rounded-xl bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)] hover:bg-[#E11D48] transition-all disabled:opacity-30 disabled:hover:bg-[#FF2A5F] flex items-center justify-center"
              >
                {isStreaming || isLoadingChat ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ArrowUp className="h-3.5 w-3.5" />
                )}
              </button>
            </form>
          </div>
        </div>
      </aside>
    </>
  );
}
