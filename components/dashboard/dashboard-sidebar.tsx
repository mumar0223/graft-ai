"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Flame,
  LayoutGrid,
  GitBranch,
  Network,
  Clock,
  FileDiff,
  Activity,
  User,
  ShieldCheck,
  Sliders,
  LogOut,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardSidebarProps {
  user: {
    id: string;
    name?: string | null;
    email: string;
    avatarUrl?: string | null;
  };
}

export function DashboardSidebar({ user }: DashboardSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [loggingOut, setLoggingOut] = React.useState(false);

  const handleSignOut = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // ignore
    }
    router.push("/login");
    router.refresh();
  };

  const workspaceLinks = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutGrid,
    },
    {
      label: "Connect Repos",
      href: "/dashboard/connect",
      icon: GitBranch,
    },
    {
      label: "Codebase Map",
      href: "/dashboard/map",
      icon: Network,
    },
    {
      label: "Nightly Automations",
      href: "/dashboard/automations",
      icon: Clock,
    },
    {
      label: "Migration Studio",
      href: "/dashboard/migrations",
      icon: FileDiff,
    },
    {
      label: "Activity Logs",
      href: "/dashboard/activity",
      icon: Activity,
    },
  ];

  const manageLinks = [
    {
      label: "Profile",
      href: "/dashboard/profile",
      icon: User,
    },
    {
      label: "Security & Tokens",
      href: "/dashboard/security",
      icon: ShieldCheck,
    },
    {
      label: "Settings",
      href: "/dashboard/settings",
      icon: Sliders,
    },
  ];

  const userInitials = (user.name || user.email || "U")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <aside className="w-[250px] min-w-[250px] max-w-[250px] h-screen bg-[#0B070E] border-r border-[#261829] flex flex-col justify-between shrink-0 select-none z-20">
      {/* Top Section */}
      <div className="flex flex-col flex-1 overflow-y-auto py-5 px-3 scrollbar-none">
        {/* Brand Header */}
        <Link
          href="/"
          className="flex items-center gap-3 px-3 py-1 mb-6 group transition-all"
        >
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_14px_rgba(255,42,95,0.4)] transition-transform group-hover:scale-105">
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#FF2A5F] opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-[#FF2A5F]" />
            </span>
            <Flame className="h-4 w-4 fill-[#FF2A5F]" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 font-bold text-sm tracking-tight text-white">
              <span>GRAFT</span>
              <span className="text-[#FF2A5F] font-mono text-xs font-semibold">AI</span>
            </div>
            <span className="text-[10px] text-zinc-500 font-mono tracking-wide">
              Modernization Ops
            </span>
          </div>
        </Link>

        {/* WORKSPACE Group */}
        <div className="mb-6">
          <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold">
            Workspace
          </div>
          <nav className="space-y-1">
            {workspaceLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                    isActive
                      ? "bg-[#FF2A5F]/12 text-white border border-[#FF2A5F]/35 shadow-[0_0_15px_rgba(255,42,95,0.18)]"
                      : "text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-[#FF2A5F]" : "text-zinc-500 group-hover:text-zinc-300"
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* MANAGE Group */}
        <div>
          <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-zinc-500 font-semibold">
            Manage
          </div>
          <nav className="space-y-1">
            {manageLinks.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                    isActive
                      ? "bg-[#FF2A5F]/12 text-white border border-[#FF2A5F]/35 shadow-[0_0_15px_rgba(255,42,95,0.18)]"
                      : "text-zinc-400 hover:text-white hover:bg-white/[0.04] border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-[#FF2A5F]" : "text-zinc-500 group-hover:text-zinc-300"
                    )}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Bottom Section */}
      <div className="p-3 border-t border-[#261829] bg-[#09060C]/60 space-y-3">
        {/* Live Engine Status Pill */}
        <div className="flex items-center justify-between px-3 py-2 rounded-lg border border-[#261829] bg-[#130D16]/80 text-[11px]">
          <div className="flex items-center gap-2 text-zinc-300">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            <span className="font-mono text-[11px] text-zinc-400">Worker Engine</span>
          </div>
          <span className="font-mono text-[10px] font-semibold text-emerald-400 bg-emerald-950/60 px-1.5 py-0.5 rounded border border-emerald-500/30">
            Ready
          </span>
        </div>

        {/* User Profile Card */}
        <div className="flex items-center justify-between p-2 rounded-lg border border-[#261829] bg-[#130D16]/50">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || "User"}
                className="h-8 w-8 rounded-full border border-zinc-700 object-cover"
              />
            ) : (
              <div className="h-8 w-8 rounded-full border border-[#FF2A5F]/40 bg-[#FF2A5F]/20 flex items-center justify-center font-bold text-xs text-[#FF2A5F]">
                {userInitials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-white truncate">
                {user.name || "Developer"}
              </div>
              <div className="text-[10px] text-zinc-500 truncate font-mono">
                {user.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loggingOut}
            title="Sign out of Cockpit"
            className="cursor-pointer p-1.5 rounded-md text-zinc-500 hover:text-red-400 hover:bg-red-950/30 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}

