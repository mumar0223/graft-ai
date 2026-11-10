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

interface NotificationsViewProps {
  initialNotifications: NotificationItem[];
}

export function NotificationsView({ initialNotifications }: NotificationsViewProps) {
  const [notifications, setNotifications] = React.useState<NotificationItem[]>(initialNotifications);
  const [filter, setFilter] = React.useState<"all" | "unread" | "errors">("all");
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  const filtered = notifications.filter((n) => {
    if (filter === "unread") return !n.read;
    if (filter === "errors") return n.type === "ERROR";
    return true;
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkAllRead = async () => {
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

  const handleClearAll = async () => {
    setNotifications([]);
    try {
      await fetch("/api/notifications?clearAll=true", {
        method: "DELETE",
      });
    } catch {
      // ignore
    }
  };

  const handleMarkSingleRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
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

  const handleDeleteSingle = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await fetch(`/api/notifications?id=${id}`, {
        method: "DELETE",
      });
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex-1 w-full overflow-y-auto px-6 lg:px-8 py-6 select-none bg-transparent">
      <div className="w-full space-y-6">
        {/* Full-Width Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-6">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-crimson" />
              <span className="text-[11px] font-mono uppercase tracking-wider text-crimson">
                Notification Center
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-foreground font-mono">
              System &amp; Pipeline Notifications
            </h1>
            <p className="text-xs sm:text-sm text-muted-foreground font-sans">
              All automated AST sweeps, sandbox retry alerts, and synthesized PR announcements.
            </p>
          </div>

          <div className="flex items-center gap-3">
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-border/70 bg-card/75 backdrop-blur-md text-xs font-mono font-bold text-muted-foreground hover:text-foreground hover:border-crimson/50 transition-colors shadow-sm"
              >
                <Check className="h-4 w-4 text-emerald-400" />
                <span>Mark All Read</span>
              </button>
            )}

            {notifications.length > 0 && (
              <button
                type="button"
                onClick={handleClearAll}
                className="cursor-pointer inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-red-900/40 bg-red-950/20 text-xs font-mono font-bold text-red-200 hover:text-white hover:border-red-500/50 hover:bg-red-900/30 transition-colors shadow-sm"
              >
                <Trash2 className="h-4 w-4 text-red-400" />
                <span>Clear All Notifications</span>
              </button>
            )}
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2">
          {[
            { key: "all", label: `All (${notifications.length})` },
            { key: "unread", label: `Unread (${unreadCount})` },
            {
              key: "errors",
              label: `Errors & Retries (${
                notifications.filter((n) => n.type === "ERROR").length
              })`,
            },
          ].map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setFilter(tab.key as any)}
              className={`cursor-pointer px-3 py-1.5 rounded-xl text-xs font-mono transition-all ${
                filter === tab.key
                  ? "bg-crimson text-white shadow-crimson-glow font-bold"
                  : "border border-border/70 bg-card/75 text-muted-foreground hover:text-foreground"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Full-Width Notifications List */}
        <div className="space-y-3">
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-border/70 bg-card/75 backdrop-blur-xl p-12 text-center text-xs text-muted-foreground font-mono space-y-2 shadow-lg">
              <p>No notifications recorded yet.</p>
            </div>
          ) : (
            filtered.map((n) => {
              const isExpanded = expandedId === n.id;
              const isError = n.type === "ERROR";

              return (
                <div
                  key={n.id}
                  className={`rounded-2xl border p-4.5 transition-all space-y-3 backdrop-blur-xl ${
                    n.read
                      ? "border-border/60 bg-card/60 opacity-85"
                      : isError
                      ? "border-red-500/40 bg-red-950/20 shadow-md"
                      : "border-crimson/50 bg-card/85 shadow-crimson-glow"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3.5 min-w-0">
                      <div
                        className={`h-9 w-9 rounded-xl border flex items-center justify-center shrink-0 ${
                          isError
                            ? "border-red-500/40 bg-red-950/40 text-rose-400"
                            : n.type === "SUCCESS"
                            ? "border-emerald-500/40 bg-emerald-950/40 text-emerald-400"
                            : "border-sky-500/40 bg-sky-950/40 text-sky-400"
                        }`}
                      >
                        {isError ? (
                          <AlertTriangle className="h-5 w-5" />
                        ) : n.type === "SUCCESS" ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <Info className="h-5 w-5" />
                        )}
                      </div>

                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-bold text-foreground font-mono truncate">{n.title}</h3>
                          {!n.read && (
                            <span className="h-2 w-2 rounded-full bg-crimson shadow-crimson-glow" />
                          )}
                        </div>
                        <p className="text-xs text-muted-foreground font-sans leading-relaxed">
                          {n.message}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {!n.read && (
                        <button
                          type="button"
                          onClick={() => handleMarkSingleRead(n.id)}
                          className="cursor-pointer p-1.5 rounded-lg border border-border/70 bg-secondary/60 text-muted-foreground hover:text-foreground hover:border-emerald-500/40 transition-colors"
                          title="Mark as read"
                        >
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteSingle(n.id)}
                        className="cursor-pointer p-1.5 rounded-lg border border-border/70 bg-secondary/60 text-muted-foreground hover:text-rose-400 hover:border-rose-500/40 transition-colors"
                        title="Clear notification"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expandable Details for Error Notifications */}
                  {n.details && (
                    <div className="pt-1">
                      <button
                        type="button"
                        onClick={() => setExpandedId(isExpanded ? null : n.id)}
                        className="cursor-pointer inline-flex items-center gap-1.5 text-xs font-mono font-bold text-crimson hover:underline"
                      >
                        <span>{isExpanded ? "Hide Diagnostic Trace" : "View Stack Trace & Retries"}</span>
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {isExpanded && (
                        <div className="mt-2.5 p-3.5 rounded-xl border border-border/70 bg-background/80 text-[11px] font-mono text-foreground whitespace-pre-wrap leading-relaxed max-h-48 overflow-y-auto">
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
                        className="inline-flex items-center gap-1.5 text-xs font-mono font-bold text-foreground hover:text-crimson transition-colors"
                      >
                        <span>{n.actionLabel || "Inspect Action"}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </Link>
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
