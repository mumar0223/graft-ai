"use client";

import * as React from "react";
import {
  MessageSquare,
  Plus,
  Pin,
  PinOff,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  PanelRightClose,
  PanelRightOpen,
  MoreVertical,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface StudioSessionSummary {
  id: string;
  title: string;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
}

interface StudioHistorySidebarProps {
  conversations: StudioSessionSummary[];
  activeChatId?: string | null;
  streamingChatIds?: string[];
  isOpen: boolean;
  onToggle: () => void;
  onSelectChat: (id: string) => void;
  onNewChat: () => void;
  onDeleteChat: (id: string) => void;
  onRenameChat: (id: string, newTitle: string) => void;
  onTogglePin: (id: string, pinned: boolean) => void;
}

export function StudioHistorySidebar({
  conversations = [],
  activeChatId,
  streamingChatIds = [],
  isOpen,
  onToggle,
  onSelectChat,
  onNewChat,
  onDeleteChat,
  onRenameChat,
  onTogglePin,
}: StudioHistorySidebarProps) {
  const [searchQuery, setSearchQuery] = React.useState("");
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editTitle, setEditTitle] = React.useState("");
  const [menuOpenId, setMenuOpenId] = React.useState<string | null>(null);

  const startRename = (conv: StudioSessionSummary, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingId(conv.id);
    setEditTitle(conv.title);
    setMenuOpenId(null);
  };

  const saveRename = (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (editTitle.trim()) {
      onRenameChat(id, editTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = (e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingId(null);
  };

  // Filter conversations
  const filtered = React.useMemo(() => {
    if (!searchQuery.trim()) return conversations;
    const q = searchQuery.toLowerCase();
    return conversations.filter((c) => c.title.toLowerCase().includes(q));
  }, [conversations, searchQuery]);

  const pinnedChats = filtered.filter((c) => c.pinned);
  const recentChats = filtered.filter((c) => !c.pinned);

  if (!isOpen) {
    return (
      <div className="absolute top-4 right-4 z-40 select-none">
        <div className="h-10 px-2 rounded-full bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border border-border hover:border-crimson/50 text-foreground flex items-center gap-1 shadow-lg hover:shadow-crimson-glow transition-all">
          <button
            type="button"
            onClick={onNewChat}
            title="New Studio Session"
            className="p-1.5 rounded-full hover:bg-secondary/60 text-muted-foreground hover:text-foreground transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggle}
            title="Open session history"
            className="p-1.5 rounded-full hover:bg-secondary/60 text-crimson hover:text-crimson/80 transition-colors cursor-pointer"
          >
            <PanelRightOpen className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <aside className="w-[280px] min-w-[280px] h-full bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border-l border-border flex flex-col justify-between shrink-0 select-none z-30 transition-all duration-200">
      {/* Top Header & New Chat */}
      <div className="p-3 border-b border-border flex flex-col gap-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground font-mono">
            Studio Sessions
          </span>
          <button
            type="button"
            onClick={onToggle}
            title="Collapse history"
            className="h-7 w-7 rounded-lg flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/60 transition-colors cursor-pointer"
          >
            <PanelRightClose className="h-4 w-4" />
          </button>
        </div>

        {/* Prominent New Chat Button */}
        <button
          type="button"
          onClick={onNewChat}
          className="w-full h-9 px-3 rounded-xl bg-gradient-to-r from-crimson to-[#D91B4B] hover:opacity-90 text-white text-xs font-semibold shadow-crimson-glow transition-all flex items-center justify-center gap-2 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>New Studio Session</span>
        </button>

        {/* Search input */}
        <div className="relative w-full">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-muted-foreground pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search sessions..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-card/75 backdrop-blur-md border border-border focus:border-crimson/60 text-xs text-foreground placeholder-muted-foreground outline-none transition-colors"
          />
        </div>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto px-2 py-3 space-y-4 text-xs scrollbar-thin">
        {/* Pinned Section */}
        {pinnedChats.length > 0 && (
          <div className="space-y-1">
            <div className="px-2 py-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-[#FF2A5F] font-mono">
              <Pin className="h-3 w-3" />
              <span>Pinned</span>
            </div>
            {pinnedChats.map((c) => renderItem(c))}
          </div>
        )}

        {/* Recents Section */}
        <div className="space-y-1">
          <div className="px-2 py-1 text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono">
            <span>Recent Sessions</span>
          </div>

          {recentChats.length === 0 && pinnedChats.length === 0 ? (
            <div className="p-4 text-center text-zinc-500 text-xs">
              No sessions found.
            </div>
          ) : (
            recentChats.map((c) => renderItem(c))
          )}
        </div>
      </div>
    </aside>
  );

  function renderItem(conv: StudioSessionSummary) {
    const isActive = conv.id === activeChatId;
    const isEditing = editingId === conv.id;
    const isGenerating = streamingChatIds.includes(conv.id);

    if (isEditing) {
      return (
        <div
          key={conv.id}
          className="flex items-center gap-1.5 px-2 py-1.5 rounded-xl bg-card/80 border border-crimson/40"
        >
          <input
            type="text"
            value={editTitle}
            onChange={(e) => setEditTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") saveRename(conv.id);
              if (e.key === "Escape") cancelRename();
            }}
            autoFocus
            className="flex-1 bg-transparent text-xs text-foreground outline-none px-1"
          />
          <button
            onClick={(e) => saveRename(conv.id, e)}
            className="text-emerald-400 hover:text-emerald-300 p-1 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
          <button
            onClick={(e) => cancelRename(e)}
            className="text-muted-foreground hover:text-foreground p-1 cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      );
    }

    return (
      <div
        key={conv.id}
        onClick={() => onSelectChat(conv.id)}
        className={cn(
          "group relative flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl transition-all cursor-pointer text-xs",
          isActive
            ? "bg-crimson/15 border border-crimson/40 text-foreground shadow-crimson-glow font-medium"
            : "hover:bg-secondary/60 border border-transparent text-muted-foreground hover:text-foreground"
        )}
      >
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <MessageSquare
            className={cn(
              "h-3.5 w-3.5 shrink-0 transition-colors",
              isActive ? "text-crimson" : "text-muted-foreground group-hover:text-foreground"
            )}
          />
          <span className="truncate">{conv.title}</span>
        </div>

        {/* Right side: Circular Loader (Default) -> Replaced by Action Buttons on Hover */}
        <div className="flex items-center shrink-0">
          {/* Circular loader when generating; hides automatically on group hover */}
          {isGenerating && (
            <div className="flex items-center justify-center h-6 w-6 group-hover:hidden text-zinc-400">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-zinc-400" />
            </div>
          )}

          {/* Hover / Active Actions: Hidden when generating until hovered, opacity-0 otherwise */}
          <div
            className={cn(
              "items-center gap-1 transition-opacity",
              isGenerating
                ? "hidden group-hover:flex"
                : "opacity-0 group-hover:opacity-100 flex"
            )}
          >
            <button
              type="button"
              title={conv.pinned ? "Unpin session" : "Pin session"}
              onClick={(e) => {
                e.stopPropagation();
                onTogglePin(conv.id, !conv.pinned);
              }}
              className={cn(
                "h-6 w-6 rounded flex items-center justify-center hover:bg-secondary/80 transition-colors cursor-pointer",
                conv.pinned ? "text-crimson" : "text-muted-foreground hover:text-foreground"
              )}
            >
              {conv.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
            </button>

            <button
              type="button"
              title="Rename session"
              onClick={(e) => startRename(conv, e)}
              className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-secondary/80 transition-colors cursor-pointer"
            >
              <Edit2 className="h-3 w-3" />
            </button>

            <button
              type="button"
              title="Delete session"
              onClick={(e) => {
                e.stopPropagation();
                onDeleteChat(conv.id);
              }}
              className="h-6 w-6 rounded flex items-center justify-center text-muted-foreground hover:text-rose-400 hover:bg-secondary/80 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    );
  }
}

