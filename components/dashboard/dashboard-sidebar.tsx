"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  GitBranch,
  FolderGit2,
  Cpu,
  Clock,
  ShieldAlert,
  User,
  Sliders,
  LogOut,
  Flame,
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DashboardSidebarProps {
  user: {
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
    try {
      setLoggingOut(true);
      await fetch("/api/auth/logout", { method: "POST" });
      router.push("/login");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  };

  const workspaceLinks = [
    {
      label: "Dashboard",
      href: "/dashboard",
      icon: LayoutDashboard,
    },
    {
      label: "Agent Studio",
      href: "/dashboard/agent-studio",
      icon: Sparkles,
    },
    {
      label: "Connect Repos",
      href: "/dashboard/connect",
      icon: GitBranch,
    },
    {
      label: "Codebase Map",
      href: "/dashboard/codebase-map",
      icon: FolderGit2,
    },
    {
      label: "Nightly Automations",
      href: "/dashboard/automations",
      icon: Clock,
    },
    {
      label: "Migration Studio",
      href: "/dashboard/migration-studio",
      icon: Cpu,
    },
    {
      label: "Security Watch",
      href: "/dashboard/vulnerabilities",
      icon: ShieldAlert,
    },
  ];

  const manageLinks = [
    {
      label: "Profile",
      href: "/dashboard/profile",
      icon: User,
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
    <aside className="w-[250px] min-w-[250px] max-w-[250px] h-screen bg-background/65 backdrop-blur-2xl backdrop-saturate-150 border-r border-border flex flex-col justify-between shrink-0 select-none z-20 transition-colors duration-200">
      {/* Top Section */}
      <div className="flex flex-col flex-1 overflow-y-auto py-5 px-3 scrollbar-none">
        {/* Brand Header */}
        <Link
          href="/"
          className="flex items-center gap-3 px-3 py-1 mb-6 group transition-all"
        >
          <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-crimson/40 bg-crimson/15 text-crimson shadow-crimson-glow transition-transform group-hover:scale-105">
            <span className="absolute -top-0.5 -right-0.5 flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-crimson opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-crimson" />
            </span>
            <Flame className="h-4 w-4 fill-crimson text-crimson" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5 font-bold text-sm tracking-tight text-foreground">
              <span>GRAFT</span>
              <span className="text-crimson font-mono text-xs font-semibold">AI</span>
            </div>
            <span className="text-[10px] text-muted-foreground font-mono tracking-wide">
              Modernization Ops
            </span>
          </div>
        </Link>

        {/* WORKSPACE Group */}
        <div className="mb-6">
          <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold">
            Workspace
          </div>
          <nav className="space-y-1">
            {workspaceLinks.map((item) => {
              const Icon = item.icon;
              const isActive =
                item.href === "/dashboard"
                  ? pathname === item.href
                  : pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 px-3 py-2 rounded-lg text-xs font-medium transition-all",
                    isActive
                      ? "bg-crimson/15 text-foreground border border-crimson/40 shadow-crimson-glow font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60 border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-crimson" : "text-muted-foreground group-hover:text-foreground"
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
          <div className="px-3 mb-2 text-[10px] font-mono uppercase tracking-wider text-muted-foreground font-semibold">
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
                      ? "bg-crimson/15 text-foreground border border-crimson/40 shadow-crimson-glow font-semibold"
                      : "text-muted-foreground hover:text-foreground hover:bg-secondary/60 border border-transparent"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0 transition-colors",
                      isActive ? "text-crimson" : "text-muted-foreground group-hover:text-foreground"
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
      <div className="p-3 border-t border-border bg-background/40 backdrop-blur-xl">
        {/* User Profile Card */}
        <div className="flex items-center justify-between p-2 rounded-lg border border-border/70 bg-card/70 backdrop-blur-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            {user.avatarUrl ? (
              <img
                src={user.avatarUrl}
                alt={user.name || "User"}
                className="h-8 w-8 rounded-full border border-border object-cover"
              />
            ) : (
              <div className="h-8 w-8 rounded-full border border-crimson/40 bg-crimson/20 flex items-center justify-center font-bold text-xs text-crimson">
                {userInitials}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-xs font-semibold text-foreground truncate">
                {user.name || "Developer"}
              </div>
              <div className="text-[10px] text-muted-foreground truncate font-mono">
                {user.email}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={loggingOut}
            title="Sign out of Cockpit"
            className="cursor-pointer p-1.5 rounded-md text-muted-foreground hover:text-red-400 hover:bg-red-950/30 transition-colors"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
