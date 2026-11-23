"use client";

import * as React from "react";

/** Mirrors ClientSafeUser from lib/auth/client-user.ts (the sanitized /api/auth/session shape). */
export interface SessionUser {
  id?: string;
  name?: string | null;
  email?: string | null;
  avatarUrl?: string | null;
  githubUsername?: string | null;
  isGithubConnected?: boolean;
}

export interface SessionData {
  isAuthenticated: boolean;
  user: SessionUser | null;
}

export interface UseSessionReturn extends SessionData {
  isLoading: boolean;
  mutate: () => Promise<void>;
}

export function useSession(initialSession?: SessionData | null): UseSessionReturn {
  const [session, setSession] = React.useState<SessionData>(() => {
    if (initialSession && typeof initialSession.isAuthenticated === "boolean") {
      return initialSession;
    }
    return { isAuthenticated: false, user: null };
  });

  const [isLoading, setIsLoading] = React.useState(!initialSession);

  const fetchSession = React.useCallback(async () => {
    try {
      const res = await fetch("/api/auth/session", {
        method: "GET",
        headers: { "Cache-Control": "no-cache" },
      });
      if (res.ok) {
        const data = await res.json();
        if (data && typeof data.isAuthenticated === "boolean") {
          setSession({
            isAuthenticated: data.isAuthenticated,
            user: data.user || null,
          });
          setIsLoading(false);
          return;
        }
      }
    } catch {
      // ignore network errors
    }
    setSession({ isAuthenticated: false, user: null });
    setIsLoading(false);
  }, []);

  React.useEffect(() => {
    // Re-verify on client mount
    fetchSession();

    // Re-check when window gains focus
    const handleFocus = () => {
      fetchSession();
    };

    window.addEventListener("focus", handleFocus);
    return () => window.removeEventListener("focus", handleFocus);
  }, [fetchSession]);

  return {
    isAuthenticated: session.isAuthenticated,
    user: session.user,
    isLoading,
    mutate: fetchSession,
  };
}

