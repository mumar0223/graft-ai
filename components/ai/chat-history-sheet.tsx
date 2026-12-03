"use client";

import * as React from "react";
import {
  X,
  Plus,
  MessageSquare,
  FolderGit2,
  Trash2,
  Clock,
  Loader2,
  Pencil,
  Check,
} from "lucide-react";
import type { ConversationItem } from "@/lib/ai/types";

interface ChatHistorySheetProps {
  isOpen: boolean;
  onClose: () => void;
  activeChatId: string | null;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat?: (id: string) => void;
  activeStreamingIds?: string[];
  /** Only this repository's conversations are listed. */
  repositoryId?: string | null;
}

export function ChatHistorySheet({
  isOpen,
  onClose,
  activeChatId,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  activeStreamingIds = [],
  repositoryId = null,
}: ChatHistorySheetProps) {
  const [conversations, setConversations] = React.useState<ConversationItem[]>([]);
  const [loading, setLoading] = React.useState(false);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editingTitle, setEditingTitle] = React.useState("");

  const fetchHistory = React.useCallback(async () => {
    // Every sidebar conversation belongs to one repository; without one there is nothing to list.
    if (!repositoryId) {
      setConversations([]);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/ai/chats?repositoryId=${encodeURIComponent(repositoryId)}`);
      if (res.ok) {
        const data = await res.json();
        const list: ConversationItem[] = data.conversations || [];
        // Defensive: keep only rows for the repository on screen.
        setConversations(list.filter((c) => c.repositoryId === repositoryId));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [repositoryId]);

  // Refetch when the sheet opens or the repository changes.
  React.useEffect(() => {
    if (isOpen) {
      fetchHistory();
    }
  }, [isOpen, fetchHistory]);

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    // 1. Instantly notify parent to abort active stream and reset if active
    onDeleteChat?.(id);

    // 2. Optimistic removal from list
    setConversations((prev) => prev.filter((c) => c.id !== id));
    if (activeChatId === id) {
      onNewChat();
    }

    setDeletingId(id);
    try {
      await fetch(`/api/ai/chats/${id}`, { method: "DELETE" });
    } catch {
      // ignore
    } finally {
      setDeletingId(null);
    }
  };

  const handleStartRename = (c: ConversationItem, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setEditingTitle(c.title);
  };

  const handleSaveRename = async (id: string, e?: React.SyntheticEvent) => {
    e?.stopPropagation();
    const trimmed = editingTitle.trim();
    if (!trimmed) {
      setEditingId(null);
      return;
    }

    // Optimistic UI update
    setConversations((prev) =>
      prev.map((c) => (c.id === id ? { ...c, title: trimmed } : c))
    );
    setEditingId(null);

    try {
      await fetch(`/api/ai/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: trimmed }),
      });
    } catch {
      // ignore
    }
  };

  if (!isOpen) return null;

  return (
    <div className="absolute inset-0 z-30 flex select-none overflow-hidden">
      {/* Backdrop ONLY for the Sidebar */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/65 backdrop-blur-xs transition-opacity animate-in fade-in duration-200"
      />

      {/* Drawer inside the Sidebar */}
      <div className="relative w-full bg-[#0E0812] h-full flex flex-col shadow-2xl z-10 animate-in slide-in-from-right duration-200">
        {/* Top Header */}
        <div className="flex items-center justify-between p-4 border-b border-[#261829]">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#FF2A5F]" />
            <span className="text-sm font-bold text-white tracking-tight">
              Conversations
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-[#1A0E1B] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* New Conversation Button */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => {
              onNewChat();
              onClose();
            }}
            className="w-full cursor-pointer flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] text-xs font-bold hover:bg-[#FF2A5F] hover:text-white transition-all shadow-[0_0_15px_rgba(255,42,95,0.25)]"
          >
            <Plus className="h-4 w-4" />
            <span>New Conversation</span>
          </button>
        </div>

        {/* Conversations List */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2">
          {loading ? (
            <div className="flex items-center justify-center p-8 text-zinc-500 text-xs">
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
              <span>Loading conversations...</span>
            </div>
          ) : conversations.length === 0 ? (
            <div className="text-center p-8 text-zinc-500 text-xs">
              No conversations found for this repository.
            </div>
          ) : (
            conversations.map((c) => {
              const isActive = c.id === activeChatId;
              const isDeleting = deletingId === c.id;
              const isEditing = editingId === c.id;

              return (
                <div
                  key={c.id}
                  onClick={() => {
                    if (isEditing) return;
                    onSelectChat(c.id);
                    onClose();
                  }}
                  className={`group cursor-pointer rounded-xl border p-3 transition-all flex items-start justify-between gap-3 ${
                    isActive
                      ? "border-[#FF2A5F]/60 bg-[#1A0E1B] shadow-[0_0_15px_rgba(255,42,95,0.15)]"
                      : "border-[#261829] bg-[#140D18] hover:border-zinc-700 hover:bg-[#180E1C]"
                  }`}
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {activeStreamingIds.includes(c.id) && (
                        <Loader2 className="h-3 w-3 animate-spin text-[#FF2A5F] shrink-0" />
                      )}
                      {isEditing ? (
                        <div
                          className="flex items-center gap-1.5 w-full"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="text"
                            autoFocus
                            value={editingTitle}
                            onChange={(e) => setEditingTitle(e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") handleSaveRename(c.id, e);
                              if (e.key === "Escape") setEditingId(null);
                            }}
                            className="bg-[#0E0812] border border-[#FF2A5F]/60 rounded px-2 py-0.5 text-xs text-white focus:outline-none w-full"
                          />
                          <button
                            type="button"
                            onClick={(e) => handleSaveRename(c.id, e)}
                            className="p-1 rounded text-emerald-400 hover:bg-emerald-950/40 shrink-0"
                            title="Save"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        </div>
                      ) : (
                        <p className="text-xs font-semibold text-white truncate">
                          {c.title}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-[10px] text-zinc-400 font-mono">
                      {c.repositoryName && (
                        <span className="inline-flex items-center gap-1 text-zinc-400">
                          <FolderGit2 className="h-2.5 w-2.5 text-[#FF2A5F]" />
                          <span className="truncate max-w-[100px]">{c.repositoryName}</span>
                        </span>
                      )}
                      <span>•</span>
                      <span className="text-zinc-500">
                        {formatRelativeTime(c.updatedAt)}
                      </span>
                    </div>
                  </div>

                  {!isEditing && (
                    <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        onClick={(e) => handleStartRename(c, e)}
                        className="cursor-pointer p-1 rounded text-zinc-500 hover:text-zinc-200 hover:bg-white/5 transition-all"
                        title="Rename conversation"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={(e) => handleDelete(c.id, e)}
                        className="cursor-pointer p-1 rounded text-zinc-500 hover:text-red-400 hover:bg-red-950/30 transition-all"
                        title="Delete conversation"
                      >
                        {isDeleting ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

function formatRelativeTime(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / (1000 * 60));
  if (mins < 60) return `${mins || 1}m`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  return `${days}d`;
}

