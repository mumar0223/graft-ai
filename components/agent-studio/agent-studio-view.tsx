"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, RotateCcw, AlertCircle, Loader2 } from "lucide-react";
import { StudioHistorySidebar, type StudioSessionSummary } from "./studio-history-sidebar";
import { StudioInput } from "./studio-input";
import { InChatRepoSelector, type RepoItem } from "./in-chat-repo-selector";
import { ThinkingAccordion } from "@/components/ai/thinking-accordion";
import { SwarmTabs } from "@/components/ai/swarm-tabs";
import { CopyMessageButton, SpeakMessageButton } from "@/components/ai/message-actions";
import type { ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";
import type { StudioInteractiveUi } from "@/lib/ai/studio-tools";

export interface StudioMessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinking?: any;
  toolCalls?: ToolCallItem[];
  subAgentTabs?: SubAgentResultTab[];
  interactiveUi?: StudioInteractiveUi | null;
  createdAt: string;
  isStreaming?: boolean;
  isError?: boolean;
  error?: string;
}

interface AgentStudioViewProps {
  initialChatId?: string;
}

export function AgentStudioView({ initialChatId }: AgentStudioViewProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loadSeqRef = React.useRef(0);
  const loadedTargetRef = React.useRef<string | null>(null);
  const hasMountedRef = React.useRef(false);

  const [conversations, setConversations] = React.useState<StudioSessionSummary[]>([]);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(initialChatId || null);
  const [messages, setMessages] = React.useState<StudioMessageItem[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);
  const [isLoadingChat, setIsLoadingChat] = React.useState(Boolean(initialChatId));
  const [chatError, setChatError] = React.useState<"not_found" | "failed" | null>(null);
  const [availableRepos, setAvailableRepos] = React.useState<RepoItem[]>([]);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [continuationMessageId, setContinuationMessageId] = React.useState<string | null>(null);

  // Background Parallel Multi-Chat Streaming Registry
  const [activeStreamMap, setActiveStreamMap] = React.useState<
    Record<
      string,
      {
        conversationId: string;
        streamingAssistant: {
          text: string;
          thoughts: string;
          toolCalls: ToolCallItem[];
          subAgentTabs: SubAgentResultTab[];
          interactiveUi: StudioInteractiveUi | null;
        };
        continuationMessageId: string | null;
        isStreaming: boolean;
      }
    >
  >({});
  const activeStreamsRef = React.useRef<
    Map<
      string,
      {
        conversationId: string;
        streamingAssistant: {
          text: string;
          thoughts: string;
          toolCalls: ToolCallItem[];
          subAgentTabs: SubAgentResultTab[];
          interactiveUi: StudioInteractiveUi | null;
        };
        continuationMessageId: string | null;
        isStreaming: boolean;
      }
    >
  >(new Map());
  const conversationMessagesMap = React.useRef<Map<string, StudioMessageItem[]>>(new Map());
  const activeChatIdRef = React.useRef<string | null>(activeChatId);
  activeChatIdRef.current = activeChatId;

  // Streaming assistant message state for the currently viewed chat
  const [streamingAssistant, setStreamingAssistant] = React.useState<{
    text: string;
    thoughts: string;
    toolCalls: ToolCallItem[];
    subAgentTabs: SubAgentResultTab[];
    interactiveUi: StudioInteractiveUi | null;
  } | null>(null);

  const isCurrentChatStreaming = Boolean(
    activeChatId
      ? activeStreamMap[activeChatId]?.isStreaming
      : Object.values(activeStreamMap).some(
          (s) => s.isStreaming && s.conversationId.startsWith("temp-")
        )
  );

  const scrollViewportRef = React.useRef<HTMLDivElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);
  const showScrollBottomRef = React.useRef(showScrollBottom);
  showScrollBottomRef.current = showScrollBottom;

  // Speech synthesis state for assistant Read Aloud
  const [speakingMessageId, setSpeakingMessageId] = React.useState<string | null>(null);

  // Clean up speech synthesis when component unmounts
  React.useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleToggleSpeak = (msgId: string, text: string) => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;

    if (speakingMessageId === msgId) {
      window.speechSynthesis.cancel();
      setSpeakingMessageId(null);
      return;
    }

    window.speechSynthesis.cancel();
    // Clean markdown formatting for clean, natural speech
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
    setShowScrollBottom(false);
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    const target = e.currentTarget;
    const isFar = target.scrollHeight - target.scrollTop - target.clientHeight > 120;
    setShowScrollBottom((prev) => (prev !== isFar ? isFar : prev));
  };

  // Synchronous pre-paint scroll restoration: Locks directly to bottom with ZERO visual jumping (VyaparSetu architecture)
  React.useLayoutEffect(() => {
    if (scrollViewportRef.current && messages.length > 0) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [messages.length, activeChatId]);

  // Keep pinned to bottom during stream only if user hasn't scrolled up
  React.useEffect(() => {
    if (
      !showScrollBottomRef.current &&
      scrollViewportRef.current &&
      (streamingAssistant?.text || streamingAssistant?.thoughts)
    ) {
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
    }
  }, [streamingAssistant?.text, streamingAssistant?.thoughts]);

  // Load user's connected repositories once on mount
  React.useEffect(() => {
    async function loadRepos() {
      try {
        const res = await fetch("/api/ai/studio/repos");
        if (res.ok) {
          const data = await res.json();
          setAvailableRepos(data.repositories || []);
        }
      } catch (err) {
        console.warn("Failed to load studio repos:", err);
      }
    }
    loadRepos();
  }, []);

  // Fetch conversations list
  const fetchConversations = React.useCallback(async () => {
    try {
      const res = await fetch("/api/ai/studio/chats");
      if (res.ok) {
        const data = await res.json();
        setConversations(data.conversations || []);
      }
    } catch (err) {
      console.warn("Failed to fetch studio conversations:", err);
    }
  }, []);

  React.useEffect(() => {
    fetchConversations();
  }, [fetchConversations]);

  // Handle URL chatId param or initialChatId reactively on mount and navigation
  React.useEffect(() => {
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
  }, [searchParams]);

  const updateUrlParam = (chatId: string | null) => {
    const url = new URL(window.location.href);
    if (chatId) {
      url.searchParams.set("chatId", chatId);
    } else {
      url.searchParams.delete("chatId");
    }
    window.history.replaceState(null, "", url.toString());
  };

  const loadChat = async (id: string) => {
    const seq = ++loadSeqRef.current;
    loadedTargetRef.current = id;
    try {
      setIsLoadingChat(true);
      setChatError(null);
      setActiveChatId(id);
      updateUrlParam(id);

      // Check if this chat is currently actively streaming in the background!
      const activeSession = activeStreamsRef.current.get(id);
      if (activeSession && activeSession.isStreaming) {
        if (loadSeqRef.current !== seq) return;
        const currentParam = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("chatId")
          : null;
        if (currentParam !== id) return;
        const cached = conversationMessagesMap.current.get(id) || [];
        setMessages(cached);
        setStreamingAssistant(activeSession.streamingAssistant);
        setContinuationMessageId(activeSession.continuationMessageId);
        setIsLoadingChat(false);
        return;
      }

      // Check if we have cached messages in memory
      const cached = conversationMessagesMap.current.get(id);
      if (cached && cached.length > 0) {
        if (loadSeqRef.current !== seq) return;
        const currentParam = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("chatId")
          : null;
        if (currentParam !== id) return;
        setMessages(cached);
        setStreamingAssistant(null);
        setContinuationMessageId(null);
        setIsLoadingChat(false);
        return;
      }

      const res = await fetch(`/api/ai/studio/chats/${id}`);
      // Strict sequence & URL check: drop stale responses if user moved away
      if (loadSeqRef.current !== seq) return;
      const currentParam = typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("chatId")
        : null;
      if (currentParam !== id) return;

      if (res.status === 404) {
        setChatError("not_found");
        setMessages([]);
        setStreamingAssistant(null);
        setActiveChatId(id);
        return;
      }
      if (!res.ok) {
        setChatError("failed");
        setMessages([]);
        setStreamingAssistant(null);
        setActiveChatId(id);
        return;
      }
      const data = await res.json();
      if (loadSeqRef.current !== seq) return;
      if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("chatId") !== id) return;

      const loaded = data.conversation?.messages || [];
      conversationMessagesMap.current.set(id, loaded);
      setMessages(loaded);
      setStreamingAssistant(null);
      setContinuationMessageId(null);
      setChatError(null);
    } catch (err) {
      if (loadSeqRef.current !== seq) return;
      console.warn("Failed to load chat:", err);
      setChatError("failed");
    } finally {
      if (loadSeqRef.current === seq) {
        setIsLoadingChat(false);
      }
    }
  };

  const handleNewChat = () => {
    loadSeqRef.current++;
    loadedTargetRef.current = null;
    setActiveChatId(null);
    setChatError(null);
    setIsLoadingChat(false);
    setMessages([]);
    setStreamingAssistant(null);
    setContinuationMessageId(null);
    updateUrlParam(null);
  };

  const handleDeleteChat = async (id: string) => {
    try {
      await fetch(`/api/ai/studio/chats/${id}`, { method: "DELETE" });
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeChatId === id) {
        handleNewChat();
      }
    } catch (err) {
      console.warn("Failed to delete chat:", err);
    }
  };

  const handleRenameChat = async (id: string, newTitle: string) => {
    try {
      await fetch(`/api/ai/studio/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle }),
      });
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
      );
    } catch (err) {
      console.warn("Failed to rename chat:", err);
    }
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    try {
      await fetch(`/api/ai/studio/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, pinned } : c))
      );
    } catch (err) {
      console.warn("Failed to pin chat:", err);
    }
  };

  // Helper to execute SSE stream in background parallel registry
  const executeStream = async (bodyPayload: any, streamTargetChatId: string) => {
    let currentAssignedChatId = streamTargetChatId;
    const targetMsgId = bodyPayload.assistantMessageId || null;

    const initialSession = {
      conversationId: currentAssignedChatId,
      streamingAssistant: {
        text: "",
        thoughts: "",
        toolCalls: [] as ToolCallItem[],
        subAgentTabs: [] as SubAgentResultTab[],
        interactiveUi: null as StudioInteractiveUi | null,
      },
      continuationMessageId: targetMsgId,
      isStreaming: true,
    };

    activeStreamsRef.current.set(currentAssignedChatId, initialSession);
    setActiveStreamMap((prev) => ({
      ...prev,
      [currentAssignedChatId]: initialSession,
    }));

    if (activeChatIdRef.current === currentAssignedChatId || activeChatIdRef.current === null) {
      setContinuationMessageId(targetMsgId);
      setStreamingAssistant(initialSession.streamingAssistant);
    }

    try {
      const res = await fetch("/api/ai/studio/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      });

      if (!res.ok) {
        throw new Error(`AI stream failed with HTTP ${res.status}`);
      }

      if (!res.body) throw new Error("No response body from stream");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      let currentText = "";
      let currentThoughts = "";
      let currentTools: ToolCallItem[] = [];
      let currentTabs: SubAgentResultTab[] = [];
      let currentInteractiveUi: StudioInteractiveUi | null = null;

      const updateLiveSession = () => {
        const updatedAssistant = {
          text: currentText,
          thoughts: currentThoughts,
          toolCalls: currentTools,
          subAgentTabs: currentTabs,
          interactiveUi: currentInteractiveUi,
        };

        const session = activeStreamsRef.current.get(currentAssignedChatId);
        if (session) {
          session.streamingAssistant = updatedAssistant;
        }

        // If user is currently looking at this session, update visible state
        if (
          activeChatIdRef.current === currentAssignedChatId ||
          (activeChatIdRef.current === null && currentAssignedChatId.startsWith("temp-"))
        ) {
          setStreamingAssistant(updatedAssistant);
        }
      };

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const rawEvent of events) {
          if (!rawEvent.trim()) continue;

          let eventName = "message";
          let dataStr = "";

          const lines = rawEvent.split("\n");
          for (const line of lines) {
            if (line.startsWith("event: ")) {
              eventName = line.slice(7).trim();
            } else if (line.startsWith("data: ")) {
              dataStr = line.slice(6).trim();
            }
          }

          if (!dataStr) continue;

          try {
            const data = JSON.parse(dataStr);

            if (eventName === "conversation_init") {
              const realId = data.conversationId;
              if (realId && realId !== currentAssignedChatId) {
                const oldSession = activeStreamsRef.current.get(currentAssignedChatId);
                if (oldSession) {
                  activeStreamsRef.current.delete(currentAssignedChatId);
                  oldSession.conversationId = realId;
                  activeStreamsRef.current.set(realId, oldSession);
                  setActiveStreamMap((prev) => {
                    const next = { ...prev };
                    delete next[currentAssignedChatId];
                    next[realId] = oldSession;
                    return next;
                  });
                }

                const cachedMsgs = conversationMessagesMap.current.get(currentAssignedChatId);
                if (cachedMsgs) {
                  conversationMessagesMap.current.delete(currentAssignedChatId);
                  conversationMessagesMap.current.set(realId, cachedMsgs);
                }

                if (activeChatIdRef.current === null || activeChatIdRef.current === currentAssignedChatId) {
                  setActiveChatId(realId);
                  updateUrlParam(realId);
                }
                currentAssignedChatId = realId;
                fetchConversations();
              }
            } else if (eventName === "thought_delta") {
              currentThoughts += data.delta;
              updateLiveSession();
            } else if (eventName === "tool_update") {
              if (Array.isArray(data.toolCalls)) currentTools = data.toolCalls;
              if (Array.isArray(data.subAgentTabs)) currentTabs = data.subAgentTabs;
              if (data.interactiveUi) currentInteractiveUi = data.interactiveUi;
              updateLiveSession();
            } else if (eventName === "text_delta") {
              currentText += data.delta;
              updateLiveSession();
            } else if (eventName === "done") {
              const targetId = targetMsgId || data.assistantMessageId;

              const completedAssistantMsg: StudioMessageItem = {
                id: data.assistantMessageId || targetId || `asst-${Date.now()}`,
                role: "assistant",
                content: currentText,
                thinking: {
                  durationSeconds: data.durationSeconds,
                  thoughts: data.thoughts || currentThoughts,
                },
                toolCalls: data.toolCalls || currentTools,
                subAgentTabs: data.subAgentTabs || currentTabs,
                interactiveUi: data.interactiveUi || currentInteractiveUi || null,
                createdAt: new Date().toISOString(),
              };

              const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
              let updatedMsgs: StudioMessageItem[];
              const hasMatch = prevMsgs.some((m) => m.id === targetId || m.id === targetMsgId || m.id === data.assistantMessageId);
              if (hasMatch) {
                updatedMsgs = prevMsgs.map((m) =>
                  m.id === targetId || m.id === targetMsgId || m.id === data.assistantMessageId
                    ? completedAssistantMsg
                    : m
                );
              } else {
                updatedMsgs = [...prevMsgs, completedAssistantMsg];
              }
              conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);

              if (activeChatIdRef.current === currentAssignedChatId) {
                setMessages(updatedMsgs);
                setContinuationMessageId(null);
                setStreamingAssistant(null);
              }

              activeStreamsRef.current.delete(currentAssignedChatId);
              setActiveStreamMap((prev) => {
                const next = { ...prev };
                delete next[currentAssignedChatId];
                return next;
              });

              fetchConversations();
            } else if (eventName === "error") {
              console.error("AI Studio stream error event:", data.error);
            }
          } catch (parseErr) {
            console.warn("Failed to parse SSE event data:", parseErr);
          }
        }
      }
    } catch (err: any) {
      console.error("Failed to stream AI message:", err);
      const errMsg: StudioMessageItem = {
        id: `err-${Date.now()}`,
        role: "assistant",
        content: "",
        isError: true,
        error: "Something went wrong. Please try again.",
        createdAt: new Date().toISOString(),
      };

      const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
      const updated = [...prevMsgs, errMsg];
      conversationMessagesMap.current.set(currentAssignedChatId, updated);

      if (activeChatIdRef.current === currentAssignedChatId) {
        setMessages(updated);
        setContinuationMessageId(null);
        setStreamingAssistant(null);
      }

      activeStreamsRef.current.delete(currentAssignedChatId);
      setActiveStreamMap((prev) => {
        const next = { ...prev };
        delete next[currentAssignedChatId];
        return next;
      });
    }
  };

  // In-place retry for failed turns (re-triggers stream in the same conversation without extra bubbles)
  const handleRetry = async (errorMsgId: string) => {
    if (isCurrentChatStreaming) return;
    const streamChatId = activeChatId || `temp-${Date.now()}`;

    // Find the last user prompt before this error
    const errIdx = messages.findIndex((m) => m.id === errorMsgId);
    let promptToRetry = "";
    if (errIdx >= 0) {
      for (let i = errIdx - 1; i >= 0; i--) {
        if (messages[i].role === "user") {
          promptToRetry = messages[i].content;
          break;
        }
      }
    }

    // Remove the error message from state
    const filtered = messages.filter((m) => m.id !== errorMsgId);
    conversationMessagesMap.current.set(streamChatId, filtered);
    setMessages(filtered);

    if (promptToRetry) {
      await executeStream(
        {
          prompt: promptToRetry,
          conversationId: activeChatId || undefined,
        },
        streamChatId
      );
    }
  };

  // 1. Send normal user message (creates user bubble)
  const handleSendMessage = async (promptText: string) => {
    if (!promptText.trim()) return;
    if (activeChatId && activeStreamMap[activeChatId]?.isStreaming) return;

    const streamChatId = activeChatId || `temp-${Date.now()}`;

    // Optimistically append user message
    const userMsg: StudioMessageItem = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: promptText,
      createdAt: new Date().toISOString(),
    };

    const currentList = conversationMessagesMap.current.get(streamChatId) || messages;
    const nextList = [...currentList, userMsg];
    conversationMessagesMap.current.set(streamChatId, nextList);

    if (activeChatIdRef.current === streamChatId || activeChatIdRef.current === null) {
      setMessages(nextList);
    }

    await executeStream(
      {
        prompt: promptText,
        conversationId: activeChatId || undefined,
      },
      streamChatId
    );
  };

  // 2. Tool Continuation (ZERO new user bubbles! Continues within SAME turn)
  const handleToolContinuation = async (toolResponse: any, assistantMessageId?: string) => {
    const streamChatId = activeChatId || `temp-${Date.now()}`;
    await executeStream(
      {
        conversationId: activeChatId || undefined,
        toolResponse,
        assistantMessageId,
      },
      streamChatId
    );
  };

  const isNewChatView =
    !activeChatId &&
    !isLoadingChat &&
    !chatError &&
    messages.length === 0 &&
    !streamingAssistant;

  // Merge live streaming sessions (including newly triggered sessions) into the history list
  const displayConversations = React.useMemo(() => {
    const list = [...conversations];
    for (const [id, session] of Object.entries(activeStreamMap)) {
      if (session.isStreaming && !list.some((c) => c.id === id)) {
        const promptSnippet = conversationMessagesMap.current.get(id)?.[0]?.content?.slice(0, 36);
        list.unshift({
          id,
          title: promptSnippet || "New Modernization Session",
          pinned: false,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
    }
    return list;
  }, [conversations, activeStreamMap]);

  return (
    <div className="relative flex h-full w-full overflow-hidden bg-transparent text-foreground font-sans">
      {/* Main Studio Viewport */}
      <div className="relative flex flex-1 flex-col h-full overflow-hidden min-w-0">
        {chatError ? (
          /* State 2: Chat Not Found / Error View (Matches Image 3) */
          <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center select-none animate-in fade-in duration-200">
            <div className="max-w-md w-full p-6 rounded-2xl border border-border bg-card/65 backdrop-blur-2xl shadow-2xl flex flex-col items-center space-y-4">
              <div className="h-10 w-10 rounded-full bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400">
                <AlertCircle className="h-5 w-5" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-semibold text-foreground">Could not load this conversation</h3>
                <p className="text-xs text-muted-foreground">
                  This session was not found or has been deleted.
                </p>
              </div>
              <div className="flex items-center gap-2.5 pt-2">
                {activeChatId && (
                  <button
                    type="button"
                    onClick={() => loadChat(activeChatId)}
                    className="px-3.5 py-1.5 rounded-lg border border-border bg-secondary/60 hover:bg-secondary text-xs text-foreground font-medium transition-colors cursor-pointer"
                  >
                    Try again
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNewChat}
                  className="px-3.5 py-1.5 rounded-lg bg-crimson hover:opacity-90 text-xs text-white font-medium shadow-crimson-glow transition-all cursor-pointer"
                >
                  Start New Session
                </button>
              </div>
            </div>
          </div>
        ) : isNewChatView ? (
          /* State 1: Centered Hero View */
          <div className="w-full h-full overflow-y-auto flex flex-col justify-center items-center py-12">
            <StudioInput
              onSend={(msg) => handleSendMessage(msg)}
              isLoading={isCurrentChatStreaming}
              isCentered={true}
            />
          </div>
        ) : (
          /* State 3: Active Chat Thread or Loading Direct Chat (Matches Image 2) */
          <div
            ref={scrollViewportRef}
            onScroll={handleScroll}
            className="relative flex-1 flex flex-col h-full overflow-y-auto w-full overscroll-y-contain scrollbar-thin"
          >
            {isLoadingChat ? (
              /* Center Loader while fetching conversation from database */
              <div className="flex-1 flex items-center justify-center py-32 animate-in fade-in duration-150">
                <Loader2 className="h-6 w-6 text-muted-foreground animate-spin" />
              </div>
            ) : (
              /* Scrollable Message List */
              <div className="flex-1 w-full max-w-3xl mx-auto px-4 md:px-6 pt-8 pb-6 space-y-6">
                {messages
                  .filter(
                    (msg) =>
                      !(
                        msg.role === "user" &&
                        msg.content?.startsWith("Target repository selected:")
                      )
                  )
                  .map((msg) => {
                    const isThisMsgContinuing = continuationMessageId === msg.id;

                    // Resolve thinking duration and stored thoughts
                    const baseDuration =
                      typeof msg.thinking === "object" && msg.thinking?.durationSeconds
                        ? msg.thinking.durationSeconds
                        : typeof msg.thinking === "string"
                        ? (() => {
                            try {
                              return JSON.parse(msg.thinking).durationSeconds;
                            } catch {
                              return undefined;
                            }
                          })()
                        : undefined;

                    const storedThoughts =
                      typeof msg.thinking === "object" && msg.thinking?.thoughts
                        ? msg.thinking.thoughts
                        : typeof msg.thinking === "string"
                        ? (() => {
                            try {
                              return JSON.parse(msg.thinking).thoughts;
                            } catch {
                              return undefined;
                            }
                          })()
                        : undefined;

                    const effectiveToolCalls =
                      isThisMsgContinuing && streamingAssistant?.toolCalls?.length
                        ? streamingAssistant.toolCalls
                        : msg.toolCalls;

                    const effectiveSubAgentTabs =
                      isThisMsgContinuing && streamingAssistant?.subAgentTabs?.length
                        ? streamingAssistant.subAgentTabs
                        : msg.subAgentTabs;

                    const effectiveContent =
                      isThisMsgContinuing && streamingAssistant?.text
                        ? streamingAssistant.text
                        : msg.content;

                    return (
                      <div key={msg.id} className="w-full">
                        {msg.role === "user" ? (
                          /* User Message Card (aligned right with Map AI color & glow) */
                          <div className="flex justify-end">
                            <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed font-sans">
                              <p className="whitespace-pre-wrap">{msg.content}</p>
                            </div>
                          </div>
                        ) : msg.isError ? (
                          /* Error Card with in-place Retry button (No OpenAI names! Matches Image 3) */
                          <div className="w-full rounded-2xl border border-rose-900/60 bg-rose-950/20 px-4 py-3 flex items-center justify-between gap-3 shadow-lg select-none animate-in fade-in duration-150">
                            <span className="text-xs text-rose-400 font-sans">
                              {msg.error || "Something went wrong. Please try again."}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRetry(msg.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-all cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Retry</span>
                            </button>
                          </div>
                        ) : (
                          /* Assistant Message (Unified Single Turn) */
                          <div className="w-full space-y-3">
                            {/* Thinking Accordion with real elapsed duration (Tool Actions Only) */}
                            <ThinkingAccordion
                              isStreaming={isThisMsgContinuing || msg.interactiveUi?.status === "pending"}
                              toolCalls={effectiveToolCalls}
                              completedDurationSeconds={baseDuration}
                            />

                            {/* In-Chat Interactive UI Tool (e.g. Repository Selector) */}
                            {msg.interactiveUi?.type === "repo_selector" && (
                              <InChatRepoSelector
                                repositories={
                                  msg.interactiveUi.data?.repositories || availableRepos
                                }
                                reason={msg.interactiveUi.data?.reason}
                                submittedValue={msg.interactiveUi.selected || null}
                                disabled={
                                  msg.interactiveUi.status === "submitted" || isThisMsgContinuing
                                }
                                onSubmit={(selection) => {
                                  // 1. Mark tool interactiveUi submitted in-place -> Immediately transforms into Markdown Detail Card
                                  setMessages((prev) =>
                                    prev.map((m) =>
                                      m.id === msg.id
                                        ? {
                                            ...m,
                                            interactiveUi: m.interactiveUi
                                              ? {
                                                  ...m.interactiveUi,
                                                  status: "submitted",
                                                  selected: selection,
                                                }
                                              : {
                                                  type: "repo_selector",
                                                  toolId: "tool-repo-select",
                                                  status: "submitted",
                                                  selected: selection,
                                                  data: {},
                                                },
                                          }
                                        : m
                                    )
                                  );
                                  // 2. Dispatch continuation to backend WITHOUT adding a user bubble, targeting this exact assistant message
                                  handleToolContinuation(
                                    {
                                      toolName: "ask_repository_selection",
                                      selection,
                                    },
                                    msg.id
                                  );
                                }}
                              />
                            )}

                            {/* Swarm Sub-Agent Tabs or Executive Briefing */}
                            {(effectiveContent?.trim()?.length ||
                              (effectiveSubAgentTabs && effectiveSubAgentTabs.length > 0)) ? (
                              <SwarmTabs
                                mainContent={effectiveContent || ""}
                                subAgentTabs={effectiveSubAgentTabs || []}
                                isStreaming={isThisMsgContinuing}
                              />
                            ) : null}

                            {/* Assistant Action Bar: Copy & Speak Aloud (only for fully completed turns, never while awaiting user input) */}
                            {!isThisMsgContinuing && msg.interactiveUi?.status !== "pending" && effectiveContent?.trim()?.length > 0 && (
                              <div className="mt-2.5 flex items-center gap-1.5 text-muted-foreground select-none">
                                <CopyMessageButton text={effectiveContent} />
                                <SpeakMessageButton
                                  isSpeaking={speakingMessageId === msg.id}
                                  onToggle={() => handleToggleSpeak(msg.id, effectiveContent)}
                                />
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}

                {/* Streaming Assistant In-Flight Message (ONLY for brand-new turns, NEVER when continuing an existing message) */}
                {streamingAssistant && !continuationMessageId && (
                  <div className="w-full space-y-3 animate-in fade-in duration-200">
                    <ThinkingAccordion
                      isStreaming={true}
                      toolCalls={streamingAssistant.toolCalls}
                    />

                    {/* Streaming In-Chat Interactive UI */}
                    {streamingAssistant.interactiveUi?.type === "repo_selector" && (
                      <InChatRepoSelector
                        repositories={
                          streamingAssistant.interactiveUi.data?.repositories || availableRepos
                        }
                        reason={streamingAssistant.interactiveUi.data?.reason}
                        submittedValue={streamingAssistant.interactiveUi.selected || null}
                        disabled={streamingAssistant.interactiveUi.status === "submitted"}
                        onSubmit={(selection) => {
                          if (streamingAssistant.interactiveUi) {
                            streamingAssistant.interactiveUi = {
                              ...streamingAssistant.interactiveUi,
                              status: "submitted",
                              selected: selection,
                            };
                          }
                          handleToolContinuation({
                            toolName: "ask_repository_selection",
                            selection,
                          });
                        }}
                      />
                    )}

                    {/* SwarmTabs: Renders immediately when sub-agent tabs exist or when final text streams! */}
                    {(streamingAssistant.subAgentTabs.length > 0 ||
                      streamingAssistant.text.trim().length > 0) && (
                      <SwarmTabs
                        mainContent={streamingAssistant.text}
                        subAgentTabs={streamingAssistant.subAgentTabs}
                        isStreaming={true}
                      />
                    )}
                  </div>
                )}

                <div ref={messagesEndRef} className="h-4" />
              </div>
            )}

            {/* Sticky Floating Input Bar: Matches VyaparSetu 1:1 (Pure gradient opacity, zero backdrop-blur on viewport) */}
            <div
              style={{
                paddingBottom:
                  "max(0.875rem, calc(env(safe-area-inset-bottom, 0px) + 0.5rem))",
              }}
              className="sticky bottom-0 w-full pointer-events-none z-20 pt-6 bg-gradient-to-t from-background via-background/90 to-transparent"
            >
              <div className="w-full max-w-3xl mx-auto px-4 md:px-6">
                <div className="relative pointer-events-auto">
                  {/* Dynamic Scroll to Bottom Button anchored directly above the input (VyaparSetu Architecture) */}
                  {showScrollBottom && (
                    <button
                      type="button"
                      onClick={() => scrollToBottom()}
                      title="Scroll to bottom"
                      className="absolute -top-11 left-1/2 -translate-x-1/2 z-30 h-8 w-8 rounded-full bg-card/90 backdrop-blur-md border border-border shadow-lg flex items-center justify-center text-foreground hover:bg-secondary/80 hover:border-crimson/40 transition-all cursor-pointer animate-in fade-in-0 zoom-in-90 duration-150"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                  )}

                  <StudioInput
                    onSend={(msg) => handleSendMessage(msg)}
                    isLoading={isCurrentChatStreaming || isLoadingChat}
                    isCentered={false}
                  />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Right History Sidebar */}
      <StudioHistorySidebar
        conversations={displayConversations}
        activeChatId={activeChatId}
        streamingChatIds={Object.keys(activeStreamMap).filter((id) => activeStreamMap[id]?.isStreaming)}
        isOpen={isSidebarOpen}
        onToggle={() => setIsSidebarOpen(!isSidebarOpen)}
        onSelectChat={(id) => {
          loadedTargetRef.current = id;
          loadChat(id);
        }}
        onNewChat={handleNewChat}
        onDeleteChat={handleDeleteChat}
        onRenameChat={handleRenameChat}
        onTogglePin={handleTogglePin}
      />
    </div>
  );
}
