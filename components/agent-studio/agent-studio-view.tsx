"use client";

import * as React from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowDown, RotateCcw, RotateCw, AlertCircle, Loader2 } from "lucide-react";
import { StudioHistorySidebar, type StudioSessionSummary } from "./studio-history-sidebar";
import { StudioInput } from "./studio-input";
import { InChatRepoSelector, type RepoItem } from "./in-chat-repo-selector";
import { PrConfirmationCard } from "@/components/ai/pr-confirmation-card";
import { isPrConfirmationCard } from "@/lib/ai/pr-confirmation-types";
import { ThinkingAccordion } from "@/components/ai/thinking-accordion";
import { SwarmTabs } from "@/components/ai/swarm-tabs";
import { MarkdownRenderer } from "@/components/ai/markdown-renderer";
import { CopyMessageButton, SpeakMessageButton } from "@/components/ai/message-actions";
import type { ToolCallItem, SubAgentResultTab } from "@/lib/ai/types";
import { applyToolDelta, type ToolDeltaEvent } from "@/lib/ai/stream-events";
import type { StudioInteractiveUi } from "@/lib/ai/studio-tools";

export interface StudioMessageItem {
  id: string;
  clientKey?: string;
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
  /** Set while the page waits for the server's saved copy of a turn whose connection dropped. */
  recovery?: TurnRecoveryState | null;
  /** All saved-turn checks finished without finding the turn: show Retry below the partial answer. */
  recoveryFailed?: boolean;
}

export interface TurnRecoveryState {
  status: "waiting" | "checking";
  /** 1-based number of the next or current check. */
  attempt: number;
  totalChecks: number;
  /** Seconds until the next check when `status` is "waiting". */
  waitSeconds: number;
}

/**
 * After a dropped connection, the saved turn is checked right away and then after these waits
 * (about 93 seconds in total). The server keeps running and saves the turn before `done`.
 */
const RECOVERY_CHECK_DELAYS_MS = [0, 3000, 6000, 12000, 24000, 48000] as const;

/** Reads `thinking.durationSeconds` from a saved (object) or serialized (string) thinking value. */
function readThinkingDuration(thinking: unknown): number {
  let value: unknown = thinking;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return 0;
    }
  }
  if (value && typeof value === "object" && "durationSeconds" in value) {
    return Number((value as { durationSeconds: unknown }).durationSeconds) || 0;
  }
  return 0;
}

/** Whole seconds since `startMs`, at least 1. Called from event handlers, never during render. */
function secondsSince(startMs: number): number {
  return Math.max(1, Math.round((Date.now() - startMs) / 1000));
}

/** Countdown line for the connection-lost box. Ticks once per second; renders on the client only. */
function RecoveryStatusLine({ recovery }: { recovery: TurnRecoveryState }) {
  const [remaining, setRemaining] = React.useState(recovery.waitSeconds);
  // The parent keys this component per check, so `remaining` starts fresh for every wait.
  React.useEffect(() => {
    if (recovery.status !== "waiting") return;
    const deadline = Date.now() + recovery.waitSeconds * 1000;
    const timer = setInterval(() => {
      setRemaining(Math.max(0, Math.ceil((deadline - Date.now()) / 1000)));
    }, 1000);
    return () => clearInterval(timer);
  }, [recovery.status, recovery.attempt, recovery.waitSeconds]);

  if (recovery.status === "checking") {
    return <>Checking for the saved answer… · check {recovery.attempt} of {recovery.totalChecks}</>;
  }
  return (
    <>
      Checking for the saved answer in {remaining}s · check {recovery.attempt} of {recovery.totalChecks}
    </>
  );
}

interface AgentStudioViewProps {
  initialChatId?: string;
}

export interface LiveStudioSession {
  conversationId: string;
  startedAt: number;
  abortController?: AbortController;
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

export function AgentStudioView({ initialChatId }: AgentStudioViewProps = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const loadSeqRef = React.useRef(0);
  const loadedTargetRef = React.useRef<string | null>(null);
  const hasMountedRef = React.useRef(false);
  const isInternalUrlUpdateRef = React.useRef(false);

  const [conversations, setConversations] = React.useState<StudioSessionSummary[]>([]);
  const [activeChatId, setActiveChatId] = React.useState<string | null>(initialChatId || null);
  const [draftKey, setDraftKey] = React.useState<string>(() => `draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
  const activeViewKey = activeChatId || draftKey;
  const activeViewKeyRef = React.useRef(activeViewKey);
  activeViewKeyRef.current = activeViewKey;

  const [messages, setMessages] = React.useState<StudioMessageItem[]>([]);
  const [isSidebarOpen, setIsSidebarOpen] = React.useState(true);
  const [isLoadingChat, setIsLoadingChat] = React.useState(Boolean(initialChatId));
  const [chatError, setChatError] = React.useState<"not_found" | "failed" | null>(null);
  const [availableRepos, setAvailableRepos] = React.useState<RepoItem[]>([]);
  const [showScrollBottom, setShowScrollBottom] = React.useState(false);
  const [continuationMessageId, setContinuationMessageId] = React.useState<string | null>(null);

  // Intent-aware scroll flags: Latches reading mode on user gesture so screen NEVER drifts
  const isUserReadingRef = React.useRef(false);
  const isProgrammaticScrollRef = React.useRef(false);
  const touchStartYRef = React.useRef(0);

  // Background Parallel Multi-Chat Streaming Registry
  const [activeStreamMap, setActiveStreamMap] = React.useState<Record<string, LiveStudioSession>>({});
  const activeStreamsRef = React.useRef<Map<string, LiveStudioSession>>(new Map());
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

  const isCurrentChatStreaming = Boolean(activeStreamMap[activeViewKey]?.isStreaming);
  const currentActiveStartedAt = activeStreamMap[activeViewKey]?.startedAt;

  const scrollViewportRef = React.useRef<HTMLDivElement>(null);
  const messagesEndRef = React.useRef<HTMLDivElement>(null);

  // Speech synthesis state for assistant Read Aloud
  const [speakingMessageId, setSpeakingMessageId] = React.useState<string | null>(null);

  // Aborted on unmount so saved-turn recovery waits stop when the user leaves Agent Studio.
  const unmountSignalRef = React.useRef<AbortSignal | null>(null);
  React.useEffect(() => {
    const controller = new AbortController();
    unmountSignalRef.current = controller.signal;
    return () => controller.abort();
  }, []);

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
      // User wheeled up -> latch reading mode immediately!
      isUserReadingRef.current = true;
      setShowScrollBottom(true);
    } else if (e.deltaY > 0) {
      // User wheeled down -> check if reached bottom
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
      // Swiping down to scroll up -> latch reading mode
      isUserReadingRef.current = true;
      setShowScrollBottom(true);
    }
  };

  // Option A: Scroll handler strictly handles boundary checks (ChatGPT Standard)
  // Passive layout shifts NEVER cancel auto-scroll; only physical user gestures do.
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

  // Post-paint auto-scroll during streaming or message updates
  React.useLayoutEffect(() => {
    const el = scrollViewportRef.current;
    if (!el || messages.length === 0) return;

    // CRITICAL: If user has scrolled up to read, NEVER touch the scroll position!
    if (isUserReadingRef.current) {
      const isScrollable = el.scrollHeight - el.clientHeight > 40;
      const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (isScrollable && distanceFromBottom > 40) {
        setShowScrollBottom(true);
      }
      return;
    }

    // User is at bottom following the stream: smoothly pin to bottom post-paint
    isProgrammaticScrollRef.current = true;
    el.scrollTop = el.scrollHeight;
    setShowScrollBottom(false);
    requestAnimationFrame(() => {
      isProgrammaticScrollRef.current = false;
    });
  }, [messages, streamingAssistant?.text]);

  // Synchronous pre-paint scroll restoration: Locks to bottom strictly on chat switch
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

    // Ignore programmatic in-place URL updates (e.g. from conversation_init)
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
    } else if (loadedTargetRef.current !== null || activeChatIdRef.current !== null) {
      handleNewChat();
    }
  }, [searchParams]);

  const updateUrlParam = (chatId: string | null) => {
    if (typeof window === "undefined") return;
    if (!window.location.pathname.includes("/dashboard/agent-studio")) return;
    // Strictly reject any temporary, draft, or in-flight internal IDs
    if (chatId?.startsWith("temp-") || chatId?.startsWith("draft-") || chatId === "__in_flight_new__") return;
    const url = new URL(window.location.href);
    if (chatId) {
      url.searchParams.set("chatId", chatId);
    } else {
      url.searchParams.delete("chatId");
    }
    isInternalUrlUpdateRef.current = true;
    window.history.replaceState(null, "", url.toString());
  };

  const loadChat = async (id: string) => {
    // If id is fake or invalid, ignore
    if (!id || id.startsWith("temp-") || id.startsWith("draft-") || id === "__in_flight_new__") return;
    const seq = ++loadSeqRef.current;
    loadedTargetRef.current = id;
    try {
      setIsLoadingChat(true);
      setChatError(null);
      setActiveChatId(id);
      setShowScrollBottom(false);
      isUserReadingRef.current = false;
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
    setDraftKey(`draft-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`);
    setChatError(null);
    setIsLoadingChat(false);
    setMessages([]);
    setStreamingAssistant(null);
    setContinuationMessageId(null);
    setShowScrollBottom(false);
    isUserReadingRef.current = false;
    updateUrlParam(null);
  };

  const handleDeleteChat = async (id: string) => {
    // 1. Instantly abort stream if currently active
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

    // 2. Optimistic UI removal from sidebar
    setConversations((prev) => prev.filter((c) => c.id !== id));

    // 3. Reset view if this was the active chat
    if (activeChatId === id || activeChatIdRef.current === id) {
      handleNewChat();
    }

    // 4. Skip backend DELETE for temporary/draft IDs
    if (!id || id.startsWith("temp-") || id.startsWith("draft-") || id === "__in_flight_new__") return;

    try {
      await fetch(`/api/ai/studio/chats/${id}`, { method: "DELETE" });
    } catch (err) {
      console.warn("Failed to delete chat:", err);
    }
  };

  const handleRenameChat = async (id: string, newTitle: string) => {
    // Instant optimistic update
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: newTitle } : c))
    );

    if (!id || id.startsWith("temp-") || id === "__in_flight_new__") return;

    try {
      await fetch(`/api/ai/studio/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: newTitle }),
      });
    } catch (err) {
      console.warn("Failed to rename chat:", err);
    }
  };

  const handleTogglePin = async (id: string, pinned: boolean) => {
    // Instant optimistic update
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pinned } : c))
    );

    if (!id || id.startsWith("temp-") || id === "__in_flight_new__") return;

    try {
      await fetch(`/api/ai/studio/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pinned }),
      });
    } catch (err) {
      console.warn("Failed to pin chat:", err);
    }
  };

  /**
   * Loads the saved conversation after a failed stream (the same request a reload makes) and
   * puts the saved assistant turn into the existing bubble. The bubble keeps its React key, so
   * nothing remounts: an open ThinkingAccordion stays open and the selected Swarm Tab stays
   * selected. Returns false when nothing was saved for this turn.
   */
  const isTurnBubble = (m: StudioMessageItem, clientKey: string | undefined, targetMsgId: string | null) =>
    Boolean(clientKey && (m.clientKey === clientKey || m.id === clientKey)) ||
    Boolean(targetMsgId && m.id === targetMsgId);

  /**
   * Loads the saved conversation (the same request a reload makes) and returns this turn's saved
   * assistant row, or null when the server has not saved it yet. A new turn is the last saved
   * message. A continuation updates an existing row, which exists before the turn finishes, so
   * it counts as saved only once its duration is above `minDurationSeconds` (the server raises it
   * when it saves the finished turn).
   */
  const loadSavedTurn = async (
    chatId: string,
    targetMsgId: string | null,
    minDurationSeconds: number
  ): Promise<{ saved: StudioMessageItem; loaded: StudioMessageItem[] } | null> => {
    if (!chatId || chatId.startsWith("draft-")) return null;
    try {
      const res = await fetch(`/api/ai/studio/chats/${chatId}`, { cache: "no-store" });
      if (!res.ok) return null;
      const data = await res.json();
      const loaded: StudioMessageItem[] = Array.isArray(data?.conversation?.messages)
        ? data.conversation.messages
        : [];
      const saved = targetMsgId ? loaded.find((m) => m.id === targetMsgId) : loaded[loaded.length - 1];
      if (saved?.role !== "assistant") return null;
      if (targetMsgId && readThinkingDuration(saved.thinking) <= minDurationSeconds) return null;
      return { saved, loaded };
    } catch {
      return null;
    }
  };

  /** Puts a saved turn into the existing bubble. It keeps its React key, so nothing remounts. */
  const applySavedTurn = (
    chatId: string,
    clientKey: string | undefined,
    targetMsgId: string | null,
    found: { saved: StudioMessageItem; loaded: StudioMessageItem[] }
  ) => {
    const prevMsgs = conversationMessagesMap.current.get(chatId) || [];
    const updatedMsgs = prevMsgs.some((m) => isTurnBubble(m, clientKey, targetMsgId))
      ? prevMsgs.map((m) =>
          isTurnBubble(m, clientKey, targetMsgId) ? { ...found.saved, clientKey: m.clientKey, isStreaming: false } : m
        )
      : found.loaded;

    conversationMessagesMap.current.set(chatId, updatedMsgs);
    if (activeViewKeyRef.current === chatId) {
      setMessages(updatedMsgs);
      setContinuationMessageId(null);
      setStreamingAssistant(null);
    }
  };

  /**
   * One check after a stream the server ended with an `error` event: an open ThinkingAccordion
   * stays open and the selected Swarm Tab stays selected. Returns false when nothing was saved.
   */
  const recoverSavedTurn = async (
    chatId: string,
    clientKey: string | undefined,
    targetMsgId: string | null,
    minDurationSeconds: number
  ): Promise<boolean> => {
    const found = await loadSavedTurn(chatId, targetMsgId, minDurationSeconds);
    if (!found) return false;
    applySavedTurn(chatId, clientKey, targetMsgId, found);
    return true;
  };

  /** Updates this turn's bubble in the chat cache, and on screen when the chat is in view. */
  const patchTurn = (
    chatId: string,
    clientKey: string | undefined,
    targetMsgId: string | null,
    update: (m: StudioMessageItem) => StudioMessageItem
  ) => {
    const prevMsgs = conversationMessagesMap.current.get(chatId) || [];
    const updatedMsgs = prevMsgs.map((m) => (isTurnBubble(m, clientKey, targetMsgId) ? update(m) : m));
    conversationMessagesMap.current.set(chatId, updatedMsgs);
    if (activeViewKeyRef.current === chatId) setMessages(updatedMsgs);
  };

  /** Resolves after `ms`, or early when any signal aborts. Returns true when it was aborted. */
  const waitOrAbort = (ms: number, signals: Array<AbortSignal | null | undefined>): Promise<boolean> =>
    new Promise((resolve) => {
      const live = signals.filter((s): s is AbortSignal => Boolean(s));
      if (live.some((s) => s.aborted)) return resolve(true);
      const finish = (aborted: boolean) => {
        clearTimeout(timer);
        live.forEach((s) => s.removeEventListener("abort", onAbort));
        resolve(aborted);
      };
      const onAbort = () => finish(true);
      const timer = setTimeout(() => finish(false), ms);
      live.forEach((s) => s.addEventListener("abort", onAbort, { once: true }));
    });

  /**
   * The connection dropped before `done`, but the server keeps running and saves the turn.
   * The partial answer stays on screen with a connection-lost box below it. The saved turn is
   * checked right away and after each wait in RECOVERY_CHECK_DELAYS_MS; when found it fills the
   * same bubble. When no check finds it, the box becomes a Retry card.
   */
  const waitForSavedTurn = async (opts: {
    chatId: string;
    clientKey: string | undefined;
    targetMsgId: string | null;
    minDurationSeconds: number;
    /** When this turn's stream started (ms), for the frozen ThinkingAccordion duration. */
    startedAt: number;
    stopSignal: AbortSignal;
  }): Promise<void> => {
    const { chatId, clientKey, targetMsgId, minDurationSeconds, startedAt, stopSignal } = opts;
    const totalChecks = RECOVERY_CHECK_DELAYS_MS.length;
    const elapsedSeconds = secondsSince(startedAt);

    // The bubble stops showing live stream state; the session stays registered, so Send stays
    // disabled for this chat until recovery ends. Switching back must not resume the live view.
    const liveSession = activeStreamsRef.current.get(chatId);
    if (liveSession) liveSession.continuationMessageId = null;
    if (activeViewKeyRef.current === chatId) {
      setContinuationMessageId(null);
      setStreamingAssistant(null);
    }

    // Freeze the partial answer: stop the live timer at the drop and leave the streamed content as is.
    patchTurn(chatId, clientKey, targetMsgId, (m) => ({
      ...m,
      isStreaming: false,
      thinking: {
        ...(m.thinking && typeof m.thinking === "object" ? m.thinking : {}),
        durationSeconds: minDurationSeconds + elapsedSeconds,
      },
      recovery: { status: "checking", attempt: 1, totalChecks, waitSeconds: 0 },
      recoveryFailed: false,
    }));

    for (let i = 0; i < totalChecks; i++) {
      const delay = RECOVERY_CHECK_DELAYS_MS[i];
      if (delay > 0) {
        patchTurn(chatId, clientKey, targetMsgId, (m) => ({
          ...m,
          recovery: { status: "waiting", attempt: i + 1, totalChecks, waitSeconds: Math.round(delay / 1000) },
        }));
        // Stops quietly when the user leaves Agent Studio or deletes this chat.
        if (await waitOrAbort(delay, [stopSignal, unmountSignalRef.current])) return;
        patchTurn(chatId, clientKey, targetMsgId, (m) => ({
          ...m,
          recovery: { status: "checking", attempt: i + 1, totalChecks, waitSeconds: 0 },
        }));
      }

      const found = await loadSavedTurn(chatId, targetMsgId, minDurationSeconds);
      if (unmountSignalRef.current?.aborted || stopSignal.aborted) return;
      if (found) {
        applySavedTurn(chatId, clientKey, targetMsgId, found);
        fetchConversations();
        return;
      }
    }

    patchTurn(chatId, clientKey, targetMsgId, (m) => ({ ...m, recovery: null, recoveryFailed: true }));
  };

  // Helper to execute SSE stream in background parallel registry
  const executeStream = async (bodyPayload: any, streamTargetChatId: string, clientKey?: string) => {
    let currentAssignedChatId = streamTargetChatId;
    const targetMsgId = bodyPayload.assistantMessageId || null;
    const abortController = new AbortController();
    // A continuation's saved row counts as finished only once its duration rises above this.
    // conversation_init carries the server's value; the cached row is the fallback.
    let continuationBaseDuration = targetMsgId
      ? readThinkingDuration(
          (conversationMessagesMap.current.get(streamTargetChatId) || []).find((m) => m.id === targetMsgId)?.thinking
        )
      : 0;

    const initialSession: LiveStudioSession = {
      conversationId: currentAssignedChatId,
      startedAt: Date.now(),
      abortController,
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

    if (activeViewKeyRef.current === currentAssignedChatId) {
      setContinuationMessageId(targetMsgId);
      setStreamingAssistant(initialSession.streamingAssistant);
    }

    // `done` is the terminal event: once it arrives, nothing after it may replace the finished turn.
    let receivedDone = false;
    // True once the server answered 200 with a body: a later failure is a dropped connection.
    let streamOpened = false;
    // True when the server itself ended the turn with an `error` event (nothing was saved).
    let serverSentError = false;

    try {
      const res = await fetch("/api/ai/studio/stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // The browser offset lets schedule tools convert local times to UTC; it is never stored.
        body: JSON.stringify({ ...bodyPayload, utcOffsetMinutes: new Date().getTimezoneOffset() }),
        signal: abortController.signal,
      });

      if (!res.ok) {
        throw new Error(`AI stream failed with HTTP ${res.status}`);
      }

      if (!res.body) throw new Error("No response body from stream");
      streamOpened = true;

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      let currentText = "";
      let currentThoughts = "";
      let currentTools: ToolCallItem[] = [];
      let currentTabs: SubAgentResultTab[] = [];
      let currentInteractiveUi: StudioInteractiveUi | null = null;
      let streamFailed = false;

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

        const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
        const updatedMsgs = prevMsgs.map((m) => {
          if (
            (clientKey && (m.clientKey === clientKey || m.id === clientKey)) ||
            (targetMsgId && m.id === targetMsgId)
          ) {
            return {
              ...m,
              content: currentText,
              isStreaming: true,
              thinking: {
                thoughts: currentThoughts,
              },
              toolCalls: currentTools,
              subAgentTabs: currentTabs,
              interactiveUi: currentInteractiveUi,
            };
          }
          return m;
        });
        conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);

        // If user is currently looking at this session, update visible state in-place
        if (activeViewKeyRef.current === currentAssignedChatId) {
          setStreamingAssistant(updatedAssistant);
          setMessages(updatedMsgs);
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
              if (targetMsgId && typeof data.baseDuration === "number") continuationBaseDuration = data.baseDuration;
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

                // Strict: only update activeChatId and URL if the user is STILL viewing this draft!
                if (activeViewKeyRef.current === currentAssignedChatId) {
                  isInternalUrlUpdateRef.current = true;
                  loadedTargetRef.current = realId;
                  activeChatIdRef.current = realId;
                  setActiveChatId(realId);
                  updateUrlParam(realId);
                }
                currentAssignedChatId = realId;
                fetchConversations();
              }
              // PR approval continuations keep the text written before the card.
              if (typeof data.baseContent === "string" && data.baseContent.trim()) {
                currentText = `${data.baseContent.trimEnd()}\n\n`;
                updateLiveSession();
              }
            } else if (eventName === "thought_delta") {
              currentThoughts += data.delta;
              updateLiveSession();
            } else if (eventName === "tool_update") {
              if (Array.isArray(data.toolCalls)) currentTools = data.toolCalls;
              if (Array.isArray(data.subAgentTabs)) currentTabs = data.subAgentTabs;
              if (data.interactiveUi) currentInteractiveUi = data.interactiveUi;
              updateLiveSession();
            } else if (eventName === "tool_delta") {
              const next = applyToolDelta(currentTools, currentTabs, data as ToolDeltaEvent);
              currentTools = next.toolCalls;
              currentTabs = next.tabs;
              updateLiveSession();
            } else if (eventName === "text_delta") {
              currentText += data.delta;
              updateLiveSession();
            } else if (eventName === "done") {
              receivedDone = true;
              const targetId = targetMsgId || data.assistantMessageId;

              const completedAssistantMsg: StudioMessageItem = {
                id: data.assistantMessageId || targetId || clientKey || `asst-${Date.now()}`,
                clientKey,
                role: "assistant",
                content: currentText,
                isStreaming: false,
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
              const hasMatch = prevMsgs.some(
                (m) =>
                  (clientKey && (m.clientKey === clientKey || m.id === clientKey)) ||
                  m.id === targetId ||
                  m.id === targetMsgId ||
                  m.id === data.assistantMessageId
              );
              if (hasMatch) {
                updatedMsgs = prevMsgs.map((m) =>
                  (clientKey && (m.clientKey === clientKey || m.id === clientKey)) ||
                  m.id === targetId ||
                  m.id === targetMsgId ||
                  m.id === data.assistantMessageId
                    ? completedAssistantMsg
                    : m
                );
              } else {
                updatedMsgs = [...prevMsgs, completedAssistantMsg];
              }
              conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);

              // Seamless in-place turn completion (Zero flash, continuous React identity)
              if (activeViewKeyRef.current === currentAssignedChatId) {
                setMessages(updatedMsgs);
                setContinuationMessageId(null);
                setStreamingAssistant(null);
              }

              fetchConversations();
            } else if (eventName === "error") {
              // Thrown after this try so the parse catch below cannot swallow it.
              streamFailed = true;
              serverSentError = true;
            }
          } catch (parseErr) {
            console.warn("Failed to parse SSE event data:", parseErr);
          }
        }
        if (streamFailed) {
          throw new Error("AI Studio stream error event received");
        }
        if (receivedDone) {
          // `done` is the last event; stop reading so a late connection reset cannot surface.
          await reader.cancel().catch(() => {});
          break;
        }
      }

      // Handle clean EOF without explicit done event (commit partial text if present)
      if (!receivedDone && (currentText || currentTabs.length > 0 || currentTools.length > 0)) {
        const assistantMessage: StudioMessageItem = {
          id: clientKey || `asst-${Date.now()}`,
          clientKey,
          role: "assistant",
          content: currentText,
          isStreaming: false,
          thinking: { thoughts: currentThoughts },
          toolCalls: currentTools,
          subAgentTabs: currentTabs,
          interactiveUi: currentInteractiveUi || null,
          createdAt: new Date().toISOString(),
        };
        const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
        const updatedMsgs = prevMsgs.some((m) => clientKey && (m.clientKey === clientKey || m.id === clientKey))
          ? prevMsgs.map((m) => (clientKey && (m.clientKey === clientKey || m.id === clientKey) ? assistantMessage : m))
          : [...prevMsgs, assistantMessage];
        conversationMessagesMap.current.set(currentAssignedChatId, updatedMsgs);
        if (activeViewKeyRef.current === currentAssignedChatId) {
          setMessages(updatedMsgs);
          setContinuationMessageId(null);
          setStreamingAssistant(null);
        }
      }
    } catch (err: any) {
      if (err?.name === "AbortError") {
        return;
      }
      // The finished turn is already on screen; a late connection error must not replace it.
      if (receivedDone) return;
      console.error("Failed to stream AI message:", err);
      // The connection dropped mid-stream while the server keeps running and saves the turn before
      // `done`. Keep the partial answer and wait for the saved turn instead of showing Retry.
      if (streamOpened && !serverSentError && !currentAssignedChatId.startsWith("draft-")) {
        await waitForSavedTurn({
          chatId: currentAssignedChatId,
          clientKey,
          targetMsgId,
          minDurationSeconds: continuationBaseDuration,
          startedAt: initialSession.startedAt,
          stopSignal: abortController.signal,
        });
        return;
      }
      // Show the saved turn, exactly as a reload would, before falling back to Retry.
      if (await recoverSavedTurn(currentAssignedChatId, clientKey, targetMsgId, continuationBaseDuration)) return;
      const errMsg: StudioMessageItem = {
        id: clientKey || `err-${Date.now()}`,
        clientKey,
        role: "assistant",
        content: "",
        isStreaming: false,
        isError: true,
        error: "Something went wrong. Please try again.",
        createdAt: new Date().toISOString(),
      };

      const prevMsgs = conversationMessagesMap.current.get(currentAssignedChatId) || [];
      const hasMatch = prevMsgs.some((m) => clientKey && (m.clientKey === clientKey || m.id === clientKey));
      const updated = hasMatch
        ? prevMsgs.map((m) => (clientKey && (m.clientKey === clientKey || m.id === clientKey) ? errMsg : m))
        : [...prevMsgs, errMsg];
      conversationMessagesMap.current.set(currentAssignedChatId, updated);

      if (activeViewKeyRef.current === currentAssignedChatId) {
        setMessages(updated);
        setContinuationMessageId(null);
        setStreamingAssistant(null);
      }
    } finally {
      // Identity-Safe cleanup: only delete if the stored entry is STILL this exact session object!
      if (activeStreamsRef.current.get(currentAssignedChatId) === initialSession) {
        activeStreamsRef.current.delete(currentAssignedChatId);
        setActiveStreamMap((prev) => {
          const next = { ...prev };
          delete next[currentAssignedChatId];
          return next;
        });
      }
    }
  };

  // In-place retry for failed turns (re-triggers stream in the same conversation without extra bubbles)
  const handleRetry = async (errorMsgId: string) => {
    if (isCurrentChatStreaming) return;
    const streamChatId = activeViewKey;

    // Find the last user prompt before this error
    const errIdx = messages.findIndex((m) => m.id === errorMsgId || (m.clientKey && m.clientKey === errorMsgId));
    let promptToRetry = "";
    if (errIdx >= 0) {
      for (let i = errIdx - 1; i >= 0; i--) {
        if (messages[i].role === "user") {
          promptToRetry = messages[i].content;
          break;
        }
      }
    }

    if (promptToRetry) {
      const clientKey = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const replacementMsg: StudioMessageItem = {
        id: clientKey,
        clientKey,
        role: "assistant",
        content: "",
        isStreaming: true,
        thinking: { durationSeconds: 0, thoughts: "" },
        toolCalls: [],
        subAgentTabs: [],
        interactiveUi: null,
        createdAt: new Date().toISOString(),
      };
      const updated = messages.map((m) =>
        m.id === errorMsgId || (m.clientKey && m.clientKey === errorMsgId) ? replacementMsg : m
      );
      conversationMessagesMap.current.set(streamChatId, updated);
      setMessages(updated);
      isUserReadingRef.current = false;
      setShowScrollBottom(false);

      await executeStream(
        {
          prompt: promptToRetry,
          conversationId: activeChatId || undefined,
        },
        streamChatId,
        clientKey
      );
    }
  };

  // 1. Send normal user message (creates user bubble + in-flight assistant turn)
  const handleSendMessage = async (promptText: string) => {
    if (!promptText.trim()) return;
    if (activeStreamMap[activeViewKey]?.isStreaming) return;

    const streamChatId = activeViewKey;
    const clientKey = `turn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    // Optimistically append user message
    const userMsg: StudioMessageItem = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: promptText,
      createdAt: new Date().toISOString(),
    };

    // In-flight assistant placeholder with stable clientKey (Single continuous React identity)
    const initialAssistantMsg: StudioMessageItem = {
      id: clientKey,
      clientKey,
      role: "assistant",
      content: "",
      isStreaming: true,
      thinking: { durationSeconds: 0, thoughts: "" },
      toolCalls: [],
      subAgentTabs: [],
      interactiveUi: null,
      createdAt: new Date().toISOString(),
    };

    const currentList = conversationMessagesMap.current.get(streamChatId) || messages;
    const nextList = [...currentList, userMsg, initialAssistantMsg];
    conversationMessagesMap.current.set(streamChatId, nextList);

    if (activeViewKeyRef.current === streamChatId) {
      setMessages(nextList);
      isUserReadingRef.current = false;
      setShowScrollBottom(false);
    }

    await executeStream(
      {
        prompt: promptText,
        conversationId: activeChatId || undefined,
      },
      streamChatId,
      clientKey
    );
  };

  // 2. Tool Continuation (ZERO new user bubbles! Continues within SAME turn)
  const handleToolContinuation = async (toolResponse: any, assistantMessageId?: string) => {
    const streamChatId = activeViewKey;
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
    !isCurrentChatStreaming;

  // History sidebar strictly renders real database conversations
  const displayConversations = React.useMemo(() => {
    return conversations;
  }, [conversations]);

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
            onWheel={handleWheel}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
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
                      (msg.isStreaming || isThisMsgContinuing) && streamingAssistant?.toolCalls?.length
                        ? streamingAssistant.toolCalls
                        : msg.toolCalls;

                    const effectiveSubAgentTabs =
                      (msg.isStreaming || isThisMsgContinuing) && streamingAssistant?.subAgentTabs?.length
                        ? streamingAssistant.subAgentTabs
                        : msg.subAgentTabs;

                    const effectiveContent =
                      (msg.isStreaming || isThisMsgContinuing) && streamingAssistant?.text
                        ? streamingAssistant.text
                        : msg.content;

                    return (
                      <div key={msg.clientKey || msg.id} className="w-full">
                        {msg.role === "user" ? (
                          /* User Message Card (aligned right with Map AI color & glow) */
                          <div className="flex justify-end">
                            <div className="max-w-[85%] rounded-2xl rounded-tr-sm bg-[#1F0E20] border border-[#FF2A5F]/40 px-3.5 py-2 text-xs text-white shadow-[0_0_15px_rgba(255,42,95,0.15)] leading-relaxed select-text break-words [overflow-wrap:anywhere]">
                              {/[┌┐└┘├┤┬┴┼─│]|\+[+-=]+\+/.test(msg.content) ? (
                                <MarkdownRenderer content={msg.content} />
                              ) : (
                                <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                              )}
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
                          /* Assistant Message (Unified Continuous React Turn) */
                          <div className="w-full space-y-3">
                            {/* Thinking Accordion with real elapsed duration (Tool Actions Only) */}
                            <ThinkingAccordion
                              isStreaming={
                                msg.isStreaming ||
                                isThisMsgContinuing ||
                                (msg.interactiveUi?.type === "repo_selector" && msg.interactiveUi?.status === "pending")
                              }
                              toolCalls={effectiveToolCalls}
                              completedDurationSeconds={baseDuration}
                              startedAt={msg.isStreaming || isThisMsgContinuing ? currentActiveStartedAt : undefined}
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
                                  msg.interactiveUi.status === "submitted" || msg.isStreaming || isThisMsgContinuing
                                }
                                onSubmit={(selection) => {
                                  // 1. Mark tool interactiveUi submitted in-place
                                  setMessages((prev) =>
                                    prev.map((m) =>
                                      m.id === msg.id || (msg.clientKey && m.clientKey === msg.clientKey)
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
                                  // 2. Dispatch continuation to backend targeting this exact assistant message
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

                            {/* In-Chat Pull Request Approval Card (same continuation flow as the repo selector) */}
                            {isPrConfirmationCard(msg.interactiveUi) && (
                              <PrConfirmationCard
                                key={msg.interactiveUi.toolId}
                                card={msg.interactiveUi}
                                disabled={msg.isStreaming || isThisMsgContinuing}
                                onDecision={(decision) => {
                                  const cardId = (msg.interactiveUi as { toolId: string }).toolId;
                                  // 1. Lock the card in place so the buttons cannot be pressed twice
                                  setMessages((prev) =>
                                    prev.map((m) =>
                                      (m.id === msg.id || (msg.clientKey && m.clientKey === msg.clientKey)) && m.interactiveUi
                                        ? {
                                            ...m,
                                            interactiveUi: { ...m.interactiveUi, status: "processing", selected: { decision } },
                                          }
                                        : m
                                    )
                                  );
                                  // 2. Continue the same assistant bubble; the server executes the decision
                                  handleToolContinuation({ type: "pr_confirmation", cardId, decision }, msg.id);
                                }}
                              />
                            )}

                            {/* Swarm Sub-Agent Tabs or Executive Briefing */}
                            {(effectiveContent?.trim()?.length ||
                              (effectiveSubAgentTabs && effectiveSubAgentTabs.length > 0)) ? (
                              <SwarmTabs
                                mainContent={effectiveContent || ""}
                                subAgentTabs={effectiveSubAgentTabs || []}
                                isStreaming={msg.isStreaming || isThisMsgContinuing}
                              />
                            ) : null}

                            {/* Connection dropped: the partial answer stays above while the saved turn is checked */}
                            {msg.recovery && (
                              <div className="w-full rounded-2xl border border-rose-900/60 bg-rose-950/20 px-4 py-3 flex items-start gap-3 shadow-lg select-none animate-in fade-in duration-150">
                                <RotateCw className="h-3.5 w-3.5 mt-0.5 shrink-0 text-rose-400 animate-spin" />
                                <div className="min-w-0 text-xs font-sans">
                                  <p className="text-rose-200">Connection lost. The server is still finishing this answer.</p>
                                  <p className="mt-0.5 font-mono text-[11px] text-rose-400/80">
                                    <RecoveryStatusLine
                                      key={`${msg.recovery.status}-${msg.recovery.attempt}`}
                                      recovery={msg.recovery}
                                    />
                                  </p>
                                </div>
                              </div>
                            )}

                            {/* No check found the saved turn: Retry below the partial answer */}
                            {msg.recoveryFailed && !msg.recovery && (
                              <div className="w-full rounded-2xl border border-rose-900/60 bg-rose-950/20 px-4 py-3 flex items-center justify-between gap-3 shadow-lg select-none animate-in fade-in duration-150">
                                <span className="text-xs text-rose-400 font-sans">
                                  The saved answer didn&apos;t arrive. You can retry, or reload later.
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleRetry(msg.id)}
                                  className="inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-medium transition-all cursor-pointer"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  <span>Retry</span>
                                </button>
                              </div>
                            )}

                            {/* Assistant Action Bar: Copy & Speak Aloud (only for fully completed turns, never while streaming or awaiting input) */}
                            {!msg.isStreaming && !isThisMsgContinuing && !msg.recovery && !msg.recoveryFailed && msg.interactiveUi?.status !== "pending" && effectiveContent?.trim()?.length > 0 && (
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
                  {/* Dynamic Scroll to Bottom Button anchored directly above the input (Option A Architecture) */}
                  {showScrollBottom && messages.length > 0 && (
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
                    isLoading={isCurrentChatStreaming}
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
