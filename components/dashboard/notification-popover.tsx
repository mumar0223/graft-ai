"use client";

import * as React from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  AlertTriangle,
  Info,
  ChevronDown,
  ChevronUp,
  Check,
  ArrowRight,
  ExternalLink,
  Trash2,
} from "lucide-react";

export interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: "INFO" | "SUCCESS" | "WARNING" | "ERROR";
  details?: string | null;
  read: boolean;
  actionUrl?: string | null;
  actionLabel?: string | null;
  createdAt: string;
}

const POPOVER_CLEARED_KEY = "graft_popover_cleared_at";
const POPOVER_DISMISSED_KEY = "graft_popover_dismissed_ids";

function getDismissedIds(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(POPOVER_DISMISSED_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export function NotificationPopover() {
  const [isOpen, setIsOpen] = React.useState(false);
  const [notifications, setNotifications] = React.useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = React.useState(0);
  const [expandedId, setExpandedId] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);

  const popoverRef = React.useRef<HTMLDivElement>(null);

  // Fetch notifications
  const fetchNotifications = React.useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/notifications?limit=20");
      if (res.ok) {
        const data = await res.json();
        const allFetched: NotificationItem[] = data.notifications || [];

        // Filter out notifications cleared or dismissed from the popover
        const clearedAtStr =
          typeof window !== "undefined"
            ? localStorage.getItem(POPOVER_CLEARED_KEY)
            : null;
        const dismissedIds = getDismissedIds();
        const clearedTime = clearedAtStr ? new Date(clearedAtStr).getTime() : 0;

        const visible = allFetched
          .filter((n) => {
            if (dismissedIds.includes(n.id)) return false;
            if (clearedTime > 0 && new Date(n.createdAt).getTime() <= clearedTime) {
              return false;
            }
            return true;
          })
          .slice(0, 5); // Popover displays top 5 visible

        setNotifications(visible);
        setUnreadCount(visible.filter((n) => !n.read).length);
      }
    } catch (err) {
      console.warn("Failed to fetch notifications:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchNotifications();

    // On-demand fetch listener: fires only when pipeline completes, errors, or changes occur (Zero polling!)
    const handleOnDemandFetch = () => {
      fetchNotifications();
    };

    window.addEventListener("graft:fetch-notifications", handleOnDemandFetch);
    return () => {
      window.removeEventListener("graft:fetch-notifications", handleOnDemandFetch);
    };
  }, [fetchNotifications]);

  // Click outside to close
  React.useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isOpen]);

  // Mark all as read
  const handleMarkAllRead = async () => {
    setUnreadCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    } catch {
      // ignore
    }
  };

  // Clear popover notifications list ONLY (Preserves full database history for /dashboard/notifications)
  const handleClearAll = async () => {
    // 1. Mark visible as read on server so unread badge clears
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllRead: true }),
      });
    } catch {
      // ignore
    }

    // 2. Persist clear cutoff timestamp in localStorage so reloading never brings them back
    if (typeof window !== "undefined") {
      localStorage.setItem(POPOVER_CLEARED_KEY, new Date().toISOString());
    }

    // 3. Clear popover state immediately
    setNotifications([]);
    setUnreadCount(0);
  };

  // Mark single as read
  const handleMarkSingleRead = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
    } catch {
      // ignore
    }
  };

  // Delete single notification from popover list ONLY (Preserves database history)
  const handleDeleteSingle = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const itemToDelete = notifications.find((n) => n.id === id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (itemToDelete && !itemToDelete.read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }

    try {
      if (typeof window !== "undefined") {
        const dismissed = getDismissedIds();
        if (!dismissed.includes(id)) {
          dismissed.push(id);
          localStorage.setItem(POPOVER_DISMISSED_KEY, JSON.stringify(dismissed));
        }
      }
    } catch {
      // ignore
    }
  };

  const toggleExpand = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setExpandedId((curr) => (curr === id ? null : id));
  };

  return (
    <div className="relative inline-block" ref={popoverRef}>
      {/* Bell Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="relative cursor-pointer h-9 w-9 flex items-center justify-center rounded-xl border border-[#28192D] bg-[#140D18] text-zinc-400 hover:text-white hover:border-[#FF2A5F]/40 backdrop-blur transition-all shadow-sm"
        title="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#FF2A5F] px-1 text-[10px] font-bold text-white shadow-[0_0_8px_#FF2A5F]">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {/* Popover Dropdown Card */}
      {isOpen && (
        <div className="absolute right-0 top-12 z-50 w-96 rounded-2xl border border-[#28192D] bg-[#110B14] p-4 shadow-[0_20px_50px_rgba(0,0,0,0.95)] space-y-3 animate-in fade-in zoom-in-95 duration-150">
          {/* Header */}
          <div className="flex items-center justify-between pb-2 border-b border-[#261829]">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-white font-mono uppercase tracking-wider">
                Notifications
              </span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-[#FF2A5F]/20 text-[#FF2A5F] border border-[#FF2A5F]/30 text-[10px] font-mono font-bold">
                  {unreadCount} new
                </span>
              )}
            </div>

            <div className="flex items-center gap-2">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="text-[11px] font-mono text-zinc-400 hover:text-white transition-colors"
                  title="Mark all as read"
                >
                  Mark read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="cursor-pointer inline-flex items-center gap-1 text-[11px] font-mono text-zinc-500 hover:text-red-400 transition-colors"
                  title="Clear all notifications"
                >
                  <Trash2 className="h-3 w-3" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          </div>

          {/* List of Latest Notifications */}
          <div className="max-h-96 overflow-y-auto space-y-2 pr-1 custom-scrollbar">
            {notifications.length === 0 ? (
              <div className="py-8 text-center text-xs text-zinc-500 font-mono">
                No notifications recorded yet.
              </div>
            ) : (
              notifications.map((n) => {
                const isExpanded = expandedId === n.id;
                const isError = n.type === "ERROR";

                return (
                  <div
                    key={n.id}
                    className={`rounded-xl border p-3 transition-all space-y-2 ${
                      n.read
                        ? "border-[#261829] bg-[#0E0812] opacity-80"
                        : isError
                        ? "border-red-500/30 bg-red-950/20 shadow-[0_0_15px_rgba(255,42,95,0.1)]"
                        : "border-[#FF2A5F]/30 bg-[#1A0E1B]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2.5">
                      <div className="flex items-start gap-2.5 min-w-0">
                        {isError ? (
                          <AlertTriangle className="h-4 w-4 text-[#FC5C65] shrink-0 mt-0.5" />
                        ) : n.type === "SUCCESS" ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                        ) : (
                          <Info className="h-4 w-4 text-[#38BDF8] shrink-0 mt-0.5" />
                        )}

                        <div className="min-w-0">
                          <h4 className="text-xs font-bold text-white truncate">{n.title}</h4>
                          <p className="text-[11px] text-zinc-400 font-sans leading-relaxed mt-0.5">
                            {n.message}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!n.read && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkSingleRead(n.id, e)}
                            className="cursor-pointer p-1 text-zinc-500 hover:text-emerald-400 transition-colors"
                            title="Mark as read"
                          >
                            <Check className="h-3 w-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleDeleteSingle(n.id, e)}
                          className="cursor-pointer p-1 text-zinc-600 hover:text-red-400 transition-colors"
                          title="Clear notification"
                        >
                          <Trash2 className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    {/* Expandable Details for Error Notifications */}
                    {n.details && (
                      <div>
                        <button
                          type="button"
                          onClick={(e) => toggleExpand(n.id, e)}
                          className="inline-flex items-center gap-1 text-[10.5px] font-mono text-[#FF2A5F] hover:underline"
                        >
                          <span>{isExpanded ? "Hide Diagnostic Trace" : "View Stack Trace & Retries"}</span>
                          {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </button>

                        {isExpanded && (
                          <div className="mt-2 p-2.5 rounded-lg border border-[#261829] bg-[#09060C] text-[10px] font-mono text-zinc-300 whitespace-pre-wrap leading-relaxed max-h-36 overflow-y-auto">
                            {n.details}
                          </div>
                        )}
                      </div>
                    )}

                    {/* Action Link */}
                    {n.actionUrl && (
                      <div className="pt-1 flex items-center justify-end">
                        <Link
                          href={n.actionUrl}
                          onClick={() => setIsOpen(false)}
                          className="inline-flex items-center gap-1 text-[10.5px] font-mono font-bold text-white hover:text-[#FF2A5F] transition-colors"
                        >
                          <span>{n.actionLabel || "Inspect"}</span>
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>

          {/* Footer: Show All Notifications */}
          <div className="pt-2 border-t border-[#261829] flex items-center justify-between">
            <Link
              href="/dashboard/notifications"
              onClick={() => setIsOpen(false)}
              className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-mono font-bold text-zinc-300 hover:text-white transition-colors"
            >
              <span>Show All Notifications</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
