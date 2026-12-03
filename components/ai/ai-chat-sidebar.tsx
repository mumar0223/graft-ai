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
import { applyToolDelta, type ToolDeltaEvent } from "@/lib/ai/stream-events";
import { ThinkingAccordion } from "./thinking-accordion";
import { SwarmTabs } from "./swarm-tabs";
import { MarkdownRenderer } from "./markdown-renderer";
import { ChatHistorySheet } from "./chat-history-sheet";
import { CopyMessageButton, SpeakMessageButton } from "./message-actions";
import { PrConfirmationCard } from "./pr-confirmation-card";
import {
  isPrConfirmationCard,
  type PrConfirmationCard as PrConfirmationCardData,
  type PrConfirmationDecision,
  type PrConfirmationToolResponse,
} from "@/lib/ai/pr-confirmation-types";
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
  clientKey?: string;
  /** In-chat card persisted on the assistant message (PR approval). */
  interactiveUi?: PrConfirmationCardData | Record<string, unknown> | null;
  isStreaming?: boolean;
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

export interface LiveSidebarSession {
  conversationId: string;
  startedAt: number;
  abortController?: AbortController;
  streamingAssistant: {
    text: string;
    thoughts: string;
    toolCalls: ToolCallItem[];
    subAgentTabs: SubAgentResultTab[];
  };
  isStreaming: boolean;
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
  const [activeChatId, setActiveChatId] = React.useState<string | null>(urlChatId);
  const [draftKey, setDraftKey] = React.useState<string>(() => `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const activeViewKey = activeChatId || draftKey;
  const activeViewKeyRef = React.useRef(activeViewKey);
  activeViewKeyRef.current = activeViewKey;

  const [isLoadingChat, setIsLoadingChat] = React.useState(Boolean(urlChatId));
  const [chatError, setChatError] = React.useState<"not_found" | "failed" | null>(null);
  const [isHistoryOpen, setIsHistoryOpen] = React.useState(false);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [speakingMessageId, setSpeakingMessageId] = React.useState<string | null>(null);

  // Intent-aware scroll flags: Latches reading mode on user gesture so screen NEVER drifts
  const isUserReadingRef = React.useRef(false);
  const isProgrammaticScrollRef = React.useRef(false);
  const touchStartYRef = React.useRef(0);

  // Background Parallel Multi-Chat Streaming Registry (1:1 with Agent Studio)
  const [activeStreamMap, setActiveStreamMap] = React.useState<Record<string, LiveSidebarSession>>({});
  const activeStreamsRef = React.useRef<Map<string, LiveSidebarSession>>(new Map());
  const conversationMessagesMap = React.useRef<Map<string, SidebarMessageItem[]>>(new Map());
  // Repository of every chat this sidebar has loaded or created. A cached or streaming chat
  // is shown only when it belongs to the repository on screen.
  const chatRepoRef = React.useRef<Map<string, string>>(new Map());
  const repositoryIdRef = React.useRef<string | null>(repositoryId ?? null);
  // Layout effects run before regular effects, so loads always see the current repository.
  React.useLayoutEffect(() => {
    repositoryIdRef.current = repositoryId ?? null;
  }, [repositoryId]);
  const belongsToCurrentRepo = (chatId: string) =>
    Boolean(repositoryIdRef.current) && chatRepoRef.current.get(chatId) === repositoryIdRef.current;
  const activeChatIdRef = React.useRef<string | null>(activeChatId);
  activeChatIdRef.current = activeChatId;

  // Internal URL guard to prevent Next.js useSearchParams from triggering re-fetches and flashes
  const isInternalUrlUpdateRef = React.useRef(false);

  // Streaming assistant message state for the currently viewed chat
  const [streamingAssistant, setStreamingAssistant] = React.useState<{
    text: string;
    thoughts: string;
    toolCalls: ToolCallItem[];
    subAgentTabs: SubAgentResultTab[];
  } | null>(null);

  const isCurrentChatStreaming = Boolean(activeStreamMap[activeViewKey]?.isStreaming);
  const currentActiveStartedAt = activeStreamMap[activeViewKey]?.startedAt;

  const scrollViewportRef = React.useRef<HTMLDivElement>(null);
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const loadSeqRef = React.useRef(0);
  const loadedTargetRef = React.useRef<string | null>(null);
  const hasMountedRef = React.useRef(false);
  const onFileReviewRef = React.useRef(onFileReview);
  onFileReviewRef.current = onFileReview;

  const updateUrlParam = (chatId: string | null) => {
    if (typeof window === "undefined") return;
    if (!window.location.pathname.includes("/dashboard/codebase-map")) return;
    if (chatId && (chatId.startsWith("temp-") || chatId.startsWith("draft-") || chatId === "__in_flight_new__")) {
      return; // NEVER expose temporary or draft tokens in URL
    }
    isInternalUrlUpdateRef.current = true;
    const url = new URL(window.location.href);
    if (chatId) {
      url.searchParams.set("chatId", chatId);
    } else {
      url.searchParams.delete("chatId");
    }
    window.history.replaceState(null, "", url.toString());
  };

  const loadChat = async (id: string) => {
    if (!id || id.startsWith("temp-") || id.startsWith("draft-") || id === "__in_flight_new__") {
      setIsLoadingChat(false);
      return;
    }
    const seq = ++loadSeqRef.current;
    loadedTargetRef.current = id;
    try {
      setIsLoadingChat(true);
      setChatError(null);
      setActiveChatId(id);
      setShowScrollBottom(false);
      isUserReadingRef.current = false;
      updateUrlParam(id);

      // Check if this chat is actively streaming in the background!
      const activeSession = activeStreamsRef.current.get(id);
      if (activeSession && activeSession.isStreaming && belongsToCurrentRepo(id)) {
        if (loadSeqRef.current !== seq) return;
        const currentParam = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("chatId")
          : null;
        if (currentParam !== id) return;
        const cached = conversationMessagesMap.current.get(id) || [];
        setMessages(cached);
        setStreamingAssistant(activeSession.streamingAssistant);
        setIsLoadingChat(false);
        return;
      }

      // Check if cached in memory
      const cached = conversationMessagesMap.current.get(id);
      if (cached && cached.length > 0 && belongsToCurrentRepo(id)) {
        if (loadSeqRef.current !== seq) return;
        const currentParam = typeof window !== "undefined"
          ? new URLSearchParams(window.location.search).get("chatId")
          : null;
        if (currentParam !== id) return;
        setMessages(cached);
        setStreamingAssistant(null);
        setIsLoadingChat(false);
        return;
      }

      const repoForLoad = repositoryIdRef.current;
      if (!repoForLoad) {
        setChatError("not_found");
        setMessages([]);
        setStreamingAssistant(null);
        setActiveChatId(id);
        return;
      }
      // The server matches chat ID, user, and repository together.
      const res = await fetch(`/api/ai/chats/${id}?repositoryId=${encodeURIComponent(repoForLoad)}`);
      if (repositoryIdRef.current !== repoForLoad) return;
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

      const loaded: SidebarMessageItem[] = data.conversation?.messages || [];
      chatRepoRef.current.set(id, repoForLoad);
      conversationMessagesMap.current.set(id, loaded);
      setMessages(loaded);
      setStreamingAssistant(null);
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
  };

  const handleNewChat = () => {
    loadSeqRef.current++;
    loadedTargetRef.current = null;
    setMessages([]);
    setActiveChatId(null);
    setDraftKey(`draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setChatError(null);
    setIsLoadingChat(false);
    setStreamingAssistant(null);
    setShowScrollBottom(false);
    isUserReadingRef.current = false;
    onFileReviewRef.current?.([]);
    updateUrlParam(null);
  };

  const handleDeleteChat = async (id: string) => {
    // 1. Instantly abort active stream
    const active = activeStreamsRef.current.get(id);
    if (active) {
      active.abortController?.abort();
      activeStreamsRef.current.delete(id);
      setActiveStreamMap((prev) => {
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }
    conversationMessagesMap.current.delete(id);
    chatRepoRef.current.delete(id);

    // 2. Reset view if this was the active chat
    if (activeChatId === id || activeChatIdRef.current === id) {
      handleNewChat();
    }

    // 3. Skip backend DELETE for temporary/draft tokens
    if (!id || id.startsWith("temp-") || id.startsWith("draft-") || id === "__in_flight_new__") return;

    try {
      await fetch(`/api/ai/chats/${id}`, { method: "DELETE" });
    } catch (err) {
      console.warn("Failed to delete chat:", err);
    }
  };

  // Reactively sync with URL ?chatId=
  React.useEffect(() => {
    const currentParam = searchParams.get("chatId");
    const targetId = currentParam || (!hasMountedRef.current ? initialChatId : null) || null;
    hasMountedRef.current = true;

    if (isInternalUrlUpdateRef.current) {
      isInternalUrlUpdateRef.current = false;
      return;
    }

    if (targetId) {
      // If already loaded in memory, never refetch or flash
      if (targetId === loadedTargetRef.current) {
        return;
      }
      loadChat(targetId);
    } else if (loadedTargetRef.current !== null || activeChatId !== null) {
      handleNewChat();
    }
  }, [searchParams]);

  // Switching repositories never carries another repository's chat into view: re-check
  // the URL's chat against the new repository, or start a fresh draft.
  const previousRepoRef = React.useRef<string | null>(repositoryId ?? null);
  React.useEffect(() => {
    const nextRepo = repositoryId ?? null;
    if (previousRepoRef.current === nextRepo) return;
    previousRepoRef.current = nextRepo;
    const chatParam =
      typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("chatId") : null;
    loadedTargetRef.current = null;
    // Deferred one tick so the reset happens outside the effect body.
    const timer = setTimeout(() => {
      if (chatParam) {
        loadChat(chatParam);
      } else {
        handleNewChat();
      }
    }, 0);
    return () => clearTimeout(timer);
    // loadChat and handleNewChat read the latest repository through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repositoryId]);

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
    isUserReadingRef.current = false;
    isProgrammaticScrollRef.current = true;
    scrollViewportRef.current.scrollTo({
      top: scrollViewportRef.current.scrollHeight,
      behavior: "smooth",
    });
    setShowScrollBottom(false);
    setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 400);
  };

  // User physical gesture detection (Mouse Wheel / Trackpad)
  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (e.deltaY < 0) {
      isUserReadingRef.current = true;
      setShowScrollBottom(true);
    } else if (e.deltaY > 0) {
      const el = scrollViewportRef.current;
      if (el) {
        const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
        if (distanceFromBottom <= 32) {
          isUserReadingRef.current = false;
          setShowScrollBottom(false);
        }
      }
    }
  };

  // User physical gesture detection (Touch Swipe)
  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartYRef.current = e.touches[0]?.clientY || 0;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    const currentY = e.touches[0]?.clientY || 0;
    const deltaY = currentY - touchStartYRef.current;
    if (deltaY > 12) {
      isUserReadingRef.current = true;
      setShowScrollBottom(true);
    }
  };

  const handleScroll = (e: React.UIEvent<HTMLDivElement>) => {
    if (isProgrammaticScrollRef.current) return;

    const target = e.currentTarget;
    const isScrollable = target.scrollHeight - target.clientHeight > 40;

    if (!isScrollable) {
      setShowScrollBottom(false);
      isUserReadingRef.current = false;
      return;
    }

    const distanceFromBottom = target.scrollHeight - target.scrollTop - target.clientHeight;

    if (distanceFromBottom <= 32) {
      // User reached the bottom -> unlock reading mode and resume auto-scrolling
      isUserReadingRef.current = false;
      setShowScrollBottom(false);
    } else if (isUserReadingRef.current && distanceFromBottom > 40) {
      setShowScrollBottom(true);
    }
  };

  // Post-paint auto-scroll during streaming or message update
  React.useLayoutEffect(() => {
    const el = scrollViewportRef.current;
    if (!el || messages.length === 0) return;

    if (isUserReadingRef.current) {
      const isScrollable = el.scrollHeight - el.clientHeight > 40;
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (isScrollable && distanceFromBottom > 40) {
        setShowScrollBottom(true);
      }
      return;
    }

    isProgrammaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    setShowScrollBottom(false);
    requestAnimationFrame(() => {
      isProgrammaticScrollRef.current = false;
    });
  }, [messages, streamingAssistant?.text]);

  // Pre-paint local scroll lock strictly on activeChatId load
  React.useLayoutEffect(() => {
    if (scrollViewportRef.current && messages.length > 0 && !isLoadingChat) {
      isUserReadingRef.current = false;
      isProgrammaticScrollRef.current = true;
      scrollViewportRef.current.scrollTop = scrollViewportRef.current.scrollHeight;
      requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    }
  }, [activeChatId]);

  const streamAssistantTurn = async (
    text: string,
    streamTargetId?: string,
    clientKey?: string,
    continuation?: { toolResponse: PrConfirmationToolResponse; assistantMessageId: string }
  ) => {
    const streamTargetChatId = streamTargetId || activeViewKey;
    let currentAssignedChatId = streamTargetChatId;
    const abortController = new AbortController();

    const initialSession: LiveSidebarSession = {
      conversationId: currentAssignedChatId,
      startedAt: Date.now(),
      abortController,
      streamingAssistant: {
        text: "",
        thoughts: "",
        toolCalls: [],
        subAgentTabs: [],
      },
      isStreaming: true,
    };

    activeStreamsRef.current.set(currentAssignedChatId, initialSession);
    setActiveStreamMap((prev) => ({
      ...prev,
      [currentAssignedChatId]: initialSession,
    }));

    if (activeViewKeyRef.current === currentAssignedChatId) {
      setStreamingAssistant(initialSession.streamingAssistant);
    }

    onFileReviewRef.current?.([]);

    let currentText = "";
    let currentThoughts = "";
    let currentTools: ToolCallItem[] = [];
    let currentTabs: SubAgentResultTab[] = [];
    let currentInteractiveUi: SidebarMessageItem["interactiveUi"] = null;
    let receivedDone = false;

    const updateLiveSession = () => {
      const updatedAssistant = {
        text: currentText,
        thoughts: currentThoughts,
        toolCalls: currentTools,
        subAgentTabs: currentTabs,
      };

      const session = activeStreamsRef.current.get(currentAssignedChatId);
      if (session) {
        session.streamingAssistant = updatedAssistant;
      }

      const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
      const updatedMsgs = prevMsgs.map((m) => {
        if (clientKey && (m.clientKey === clientKey || m.id === clientKey)) {
          return {
            ...m,
            content: currentText,
            isStreaming: true,
            thinking: JSON.stringify({ thoughts: currentThoughts }),
            toolCalls: currentTools,
            subAgentTabs: currentTabs,
            // Keep the existing card visible until the server sends its updated state.
            interactiveUi: currentInteractiveUi ?? m.interactiveUi ?? null,
          };
        }
        return m;
      });
      conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);

      if (activeViewKeyRef.current === currentAssignedChatId) {
        setStreamingAssistant(updatedAssistant);
        setMessages(updatedMsgs);
      }
    };

    try {
      const res = await fetch("/api/ai/stream", {
        method: "POST",
        signal: abortController.signal,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(continuation
            ? { toolResponse: continuation.toolResponse, assistantMessageId: continuation.assistantMessageId }
            : { prompt: text }),
          conversationId:
            currentAssignedChatId.startsWith("draft-") || currentAssignedChatId === "__in_flight_new__"
              ? undefined
              : currentAssignedChatId,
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
          let data: any = {};
          try {
            data = JSON.parse(matchData[1]);
          } catch {
            continue;
          }

          if (eventType === "conversation_init") {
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

              if (repositoryId) chatRepoRef.current.set(realId, repositoryId);
              const cachedMsgs = conversationMessagesMap.current.get(currentAssignedChatId);
              if (cachedMsgs) {
                conversationMessagesMap.current.delete(currentAssignedChatId);
                conversationMessagesMap.current.set(realId, cachedMsgs);
              }

              if (activeViewKeyRef.current === currentAssignedChatId) {
                isInternalUrlUpdateRef.current = true;
                loadedTargetRef.current = realId;
                activeChatIdRef.current = realId;
                setActiveChatId(realId);
                updateUrlParam(realId);
              }
              currentAssignedChatId = realId;
            }
            // PR approval continuations keep the text written before the card.
            if (typeof data.baseContent === "string" && data.baseContent.trim()) {
              currentText = `${data.baseContent.trimEnd()}\n\n`;
              updateLiveSession();
            }
          } else if (eventType === "thought_delta") {
            currentThoughts += data.delta || "";
            updateLiveSession();
          } else if (eventType === "tool_update") {
            currentTools = data.toolCalls || [];
            currentTabs = data.subAgentTabs || [];
            if (data.interactiveUi) currentInteractiveUi = data.interactiveUi;
            updateLiveSession();

            const files = extractInspectedFilesFromToolCalls(currentTools);
            if (files.length > 0) {
              onFileReviewRef.current?.(files);
            }
          } else if (eventType === "tool_delta") {
            const delta = data as ToolDeltaEvent;
            const previousToolCall = delta.toolCall?.id
              ? currentTools.find((tc) => tc.id === delta.toolCall?.id)
              : undefined;
            const next = applyToolDelta(currentTools, currentTabs, delta);
            currentTools = next.toolCalls;
            currentTabs = next.tabs;
            updateLiveSession();
            // Re-highlight the graph only when a tool call's inspected files changed, not on every markdown chunk.
            const filesChanged =
              Boolean(delta.toolCall) &&
              (!previousToolCall ||
                (previousToolCall.files ?? []).join("\n") !== (delta.toolCall?.files ?? []).join("\n"));
            if (filesChanged) {
              const files = extractInspectedFilesFromToolCalls(currentTools);
              if (files.length > 0) {
                onFileReviewRef.current?.(files);
              }
            }
          } else if (eventType === "text_delta") {
            currentText += data.delta || "";
            updateLiveSession();
          } else if (eventType === "error") {
            throw new Error(data.error || "An error occurred. Please try again later.");
          } else if (eventType === "done") {
            receivedDone = true;
            onFileReviewRef.current?.([]);

            const assistantMessage: SidebarMessageItem = {
              // The durable DB id lets a later approval click target this exact message.
              id: data.assistantMessageId || clientKey || nextSidebarMsgId("asst"),
              clientKey,
              role: "assistant",
              content: currentText,
              isStreaming: false,
              interactiveUi: data.interactiveUi || currentInteractiveUi || null,
              thinking: JSON.stringify({
                durationSeconds: data.durationSeconds,
                thoughts: data.thoughts || currentThoughts,
              }),
              toolCalls: data.toolCalls || currentTools,
              subAgentTabs: data.subAgentTabs || currentTabs,
              createdAt: new Date().toISOString(),
            };

            const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
            const hasMatch = prevMsgs.some((m) => clientKey && (m.clientKey === clientKey || m.id === clientKey));
            const updatedMsgs = hasMatch
              ? prevMsgs.map((m) => (clientKey && (m.clientKey === clientKey || m.id === clientKey) ? assistantMessage : m))
              : [...prevMsgs, assistantMessage];
            conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);

            if (activeViewKeyRef.current === currentAssignedChatId) {
              setMessages(updatedMsgs);
              setStreamingAssistant(null);
            }
          }
        }
      }

      if (!receivedDone && (currentText || currentTabs.length > 0 || currentTools.length > 0)) {
        const assistantMessage: SidebarMessageItem = {
          id: clientKey || nextSidebarMsgId("asst"),
          clientKey,
          role: "assistant",
          content: currentText,
          isStreaming: false,
          toolCalls: currentTools,
          subAgentTabs: currentTabs,
          interactiveUi: currentInteractiveUi,
          createdAt: new Date().toISOString(),
        };
        const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
        const hasMatch = prevMsgs.some((m) => clientKey && (m.clientKey === clientKey || m.id === clientKey));
        const updatedMsgs = hasMatch
          ? prevMsgs.map((m) => (clientKey && (m.clientKey === clientKey || m.id === clientKey) ? assistantMessage : m))
          : [...prevMsgs, assistantMessage];
        conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);
        if (activeViewKeyRef.current === currentAssignedChatId) {
          setMessages(updatedMsgs);
          setStreamingAssistant(null);
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      // A failed approval click must not replace the card bubble; show the error below it instead.
      const errKey = continuation ? nextSidebarMsgId("err") : clientKey;
      const errMsg: SidebarMessageItem = {
        id: errKey || nextSidebarMsgId("err"),
        clientKey: errKey,
        role: "assistant",
        content: "",
        isStreaming: false,
        isError: true,
        error: "Something went wrong. Please try again later.",
        createdAt: new Date().toISOString(),
      };
      const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
      const hasMatch = prevMsgs.some((m) => errKey && (m.clientKey === errKey || m.id === errKey));
      const updatedMsgs = hasMatch
        ? prevMsgs.map((m) => (errKey && (m.clientKey === errKey || m.id === errKey) ? errMsg : m))
        : [...prevMsgs, errMsg];
      conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);
      if (activeViewKeyRef.current === currentAssignedChatId) {
        setMessages(updatedMsgs);
        setStreamingAssistant(null);
      }
    } finally {
      if (activeStreamsRef.current.get(currentAssignedChatId) === initialSession) {
        activeStreamsRef.current.delete(currentAssignedChatId);
        setActiveStreamMap((prev) => {
          const next = { ...prev };
          delete next[currentAssignedChatId];
          return next;
        });
      }
      if (activeViewKeyRef.current === currentAssignedChatId) {
        setStreamingAssistant(null);
      }
      onFileReviewRef.current?.([]);
    }
  };

  const handleSendMessage = async (textToSend?: string) => {
    const text = (textToSend || inputText).trim();
    if (!text || isCurrentChatStreaming) return;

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

    const clientKey = nextSidebarMsgId("turn");
    const initialAssistantMsg: SidebarMessageItem = {
      id: clientKey,
      clientKey,
      role: "assistant",
      content: "",
      isStreaming: true,
      thinking: JSON.stringify({ durationSeconds: 0, thoughts: "" }),
      toolCalls: [],
      subAgentTabs: [],
      createdAt: new Date().toISOString(),
    };

    const targetChatId = activeViewKey;
    const prevMsgs = conversationMessagesMap.current.get(targetChatId) || messages || [];
    const updated = [...prevMsgs, userMessage, initialAssistantMsg];
    conversationMessagesMap.current.set(targetChatId, updated);

    if (activeViewKeyRef.current === targetChatId) {
      setMessages(updated);
      isUserReadingRef.current = false;
      setShowScrollBottom(false);
    }

    await streamAssistantTurn(text, targetChatId, clientKey);
  };

  // PR approval click: continue the same assistant bubble (no new user message).
  const handleCardDecision = async (msg: SidebarMessageItem, decision: PrConfirmationDecision) => {
    if (isCurrentChatStreaming || !isPrConfirmationCard(msg.interactiveUi)) return;
    const cardId = msg.interactiveUi.toolId;
    const targetKey = msg.clientKey || msg.id;
    const chatId = activeViewKey;
    const locked = messages.map((m) =>
      (m.clientKey || m.id) === targetKey && isPrConfirmationCard(m.interactiveUi)
        ? { ...m, interactiveUi: { ...m.interactiveUi, status: "processing" as const, selected: { decision } } }
        : m
    );
    conversationMessagesMap.current.set(chatId, locked);
    setMessages(locked);
    await streamAssistantTurn("", chatId, targetKey, {
      toolResponse: { type: "pr_confirmation", cardId, decision },
      assistantMessageId: msg.id,
    });
  };

  const handleRetry = async (errorMsgId: string) => {
    if (isCurrentChatStreaming) return;
    const idx = messages.findIndex((m) => m.id === errorMsgId || (m.clientKey && m.clientKey === errorMsgId));
    if (idx <= 0) return;

    let precedingPrompt = "";
    for (let i = idx - 1; i >= 0; i--) {
      if (messages[i].role === "user" && messages[i].content.trim()) {
        precedingPrompt = messages[i].content;
        break;
      }
    }
    if (!precedingPrompt) return;

    const clientKey = nextSidebarMsgId("turn");
    const replacementMsg: SidebarMessageItem = {
      id: clientKey,
      clientKey,
      role: "assistant",
      content: "",
      isStreaming: true,
      thinking: JSON.stringify({ durationSeconds: 0, thoughts: "" }),
      toolCalls: [],
      subAgentTabs: [],
      createdAt: new Date().toISOString(),
    };

    const targetChatId = activeViewKey;
    const updated = messages.map((m) =>
      m.id === errorMsgId || (m.clientKey && m.clientKey === errorMsgId) ? replacementMsg : m
    );
    conversationMessagesMap.current.set(targetChatId, updated);
    setMessages(updated);
    isUserReadingRef.current = false;
    setShowScrollBottom(false);

    await streamAssistantTurn(precedingPrompt, targetChatId, clientKey);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!isCurrentChatStreaming) {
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
    !isCurrentChatStreaming;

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
          repositoryId={repositoryId}
          isOpen={isHistoryOpen}
          onClose={() => setIsHistoryOpen(false)}
          activeChatId={activeChatId}
          onSelectChat={(id) => {
            loadedTargetRef.current = id;
            loadChat(id);
          }}
          onNewChat={handleNewChat}
          onDeleteChat={handleDeleteChat}
          activeStreamingIds={Object.keys(activeStreamMap)}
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
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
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
                  <h3 className="text-xs font-semibold text-white">
                    {chatError === "not_found" ? "No conversation found" : "Could not load conversation"}
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    {chatError === "not_found"
                      ? `There is no conversation with this ID for ${repoName}. It may belong to another repository or have been deleted.`
                      : "Failed to load chat messages."}
                  </p>
                </div>
                <div className="flex items-center gap-2 pt-1 w-full">
                  {/* Retrying a chat that isn't in this repository can never succeed. */}
                  {activeChatId && chatError !== "not_found" && (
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
                    Start new chat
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
                      <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed select-text break-words [overflow-wrap:anywhere]">
                        {/[┌┐└┘├┤┬┴┼─│]|\+[+-=]+\+/.test(m.content) ? (
                          <MarkdownRenderer content={m.content} />
                        ) : (
                          <p className="whitespace-pre-wrap break-words">{m.content}</p>
                        )}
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
                  <div key={m.clientKey || m.id} className="w-full space-y-2.5 select-text">
                    <ThinkingAccordion
                      isStreaming={Boolean(m.isStreaming)}
                      toolCalls={m.toolCalls}
                      completedDurationSeconds={parseThinkingDuration(m.thinking)}
                      startedAt={m.isStreaming ? currentActiveStartedAt : undefined}
                    />

                    {isPrConfirmationCard(m.interactiveUi) && (
                      <PrConfirmationCard
                        key={m.interactiveUi.toolId}
                        compact
                        card={m.interactiveUi}
                        disabled={Boolean(m.isStreaming) || isCurrentChatStreaming}
                        onDecision={(decision) => handleCardDecision(m, decision)}
                      />
                    )}

                    {hasSwarmOrText && (
                      <SwarmTabs
                        mainContent={m.content || ""}
                        subAgentTabs={m.subAgentTabs || []}
                        isStreaming={Boolean(m.isStreaming)}
                      />
                    )}

                    {!m.isStreaming && m.content?.trim()?.length > 0 && (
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
            </div>
          )}
          </div>

          {/* FLOATING OVERLAY INPUT BAR (Matches Agent Studio — expands upward cleanly without shrinking chat viewport) */}
          <div className="absolute bottom-0 inset-x-0 z-20 pointer-events-none pt-6 pb-3 px-3 bg-gradient-to-t from-[#0E0812] via-[#0E0812]/90 to-transparent select-none">
            {showScrollBottom && messages.length > 0 && (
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
                disabled={!inputText.trim() || isCurrentChatStreaming || isLoadingChat}
                className="cursor-pointer shrink-0 h-8 w-8 rounded-xl bg-[#FF2A5F] text-white shadow-[0_0_12px_rgba(255,42,95,0.4)] hover:bg-[#E11D48] transition-all disabled:opacity-30 disabled:hover:bg-[#FF2A5F] flex items-center justify-center"
              >
                {isCurrentChatStreaming || isLoadingChat ? (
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
