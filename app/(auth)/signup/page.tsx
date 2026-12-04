"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Flame, ArrowRight, Lock, Mail, User, Loader2 } from "lucide-react";
import { FloatingToast, type FloatingToastState } from "@/components/ui/floating-toast";
import { triggerBoo } from "@/components/haunted/auth-haunt";

export default function SignupPage() {
  const router = useRouter();
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [toast, setToast] = React.useState<FloatingToastState | null>(null);
  const [loading, setLoading] = React.useState(false);
  const dismissToast = React.useCallback(() => setToast(null), []);
  const setError = React.useCallback((message: string) => {
    setToast({ type: "ERROR", message });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setToast(null);
    setLoading(true);

    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password }),
      });

      const data = await res.json();

      if (!res.ok) {
        const rawError = data.error || "Failed to create account.";
        if (
          rawError.includes("TURBOPACK") ||
          rawError.includes("prisma") ||
          rawError.includes("invocation") ||
          rawError.includes("database server") ||
          rawError.includes("Can't reach")
        ) {
          setError("Database server is currently unreachable. Please check your connection and try again.");
        } else {
          // Signup was refused (for example, the email is taken): jumpscare, then the toast explains.
          triggerBoo("This soul could not be raised. The note in the corner says why.");
          setError(rawError);
        }
        setLoading(false);
        return;
      }

      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("An unexpected error occurred. Please try again.");
      setLoading(false);
    }
  };

  return (
    <div className="rounded-2xl border border-[#261829] bg-[#130D16]/90 p-8 shadow-[0_10px_50px_rgba(0,0,0,0.8)] backdrop-blur-2xl">
      {/* Brand Header */}
      <div className="text-center mb-8">
        <Link href="/" className="inline-flex items-center gap-2 mb-4 group">
          <div className="relative flex h-9 w-9 items-center justify-center rounded-lg border border-[#FF2A5F]/40 bg-[#FF2A5F]/15 text-[#FF2A5F] shadow-[0_0_14px_rgba(255,42,95,0.4)] transition-transform group-hover:scale-105">
              <Flame className="h-5 w-5 fill-[#FF2A5F] text-[#FF2A5F]" />
            </div>
          <span className="flex items-center gap-1.5 text-base font-bold tracking-tight text-white">
              <span>GRAFT</span>
              <span className="text-[#FF2A5F] font-mono text-xs font-semibold">AI</span>
            </span>
        </Link>
        <h1 className="text-2xl font-bold tracking-tight text-white">
          Create Your Account
        </h1>
        <p className="text-xs text-zinc-400 mt-1">
          Start modernizing repositories with dual-layer verified sessions
        </p>
      </div>

      {/* Sign-up errors float over the page so the form never shifts */}
      <FloatingToast toast={toast} onDismiss={dismissToast} />

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Full Name
          </label>
          <div className="relative">
            <User className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ada Lovelace"
              className="w-full rounded-lg border border-[#261829] bg-[#09060C] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:border-[#FF2A5F] focus:outline-none focus:ring-1 focus:ring-[#FF2A5F] transition-colors"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-zinc-300 mb-1.5">
            Email Address
          </label>
          <div className="relative">
            <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="developer@company.com"
              className="w-full rounded-lg border border-[#261829] bg-[#09060C] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:border-[#FF2A5F] focus:outline-none focus:ring-1 focus:ring-[#FF2A5F] transition-colors"
            />
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="block text-xs font-medium text-zinc-300">
              Password
            </label>
            <span className="text-[11px] text-zinc-500">Min 6 characters</span>
          </div>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••••••"
              className="w-full rounded-lg border border-[#261829] bg-[#09060C] pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-zinc-600 focus:border-[#FF2A5F] focus:outline-none focus:ring-1 focus:ring-[#FF2A5F] transition-colors"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-2 inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#FF2A5F] bg-[#FF2A5F] text-xs font-bold text-white shadow-[0_0_20px_rgba(255,42,95,0.4)] transition-all hover:bg-[#E11D48] hover:shadow-[0_0_25px_rgba(255,42,95,0.6)] disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Creating Account...</span>
            </>
          ) : (
            <>
              <span>Get Started</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </>
          )}
        </button>
      </form>

      {/* Divider */}
      <div className="relative my-6">
        <div className="absolute inset-0 flex items-center">
          <div className="w-full border-t border-[#261829]" />
        </div>
        <div className="relative flex justify-center text-xs">
          <span className="bg-[#130D16] px-3 font-mono text-zinc-500">OR</span>
        </div>
      </div>

      {/* GitHub OAuth Button */}
      <button
        type="button"
        onClick={() => {
          window.location.href = "/api/auth/github";
        }}
        className="w-full inline-flex h-10 items-center justify-center gap-2.5 rounded-lg border border-[#261829] bg-[#09060C] text-xs font-semibold text-zinc-300 transition-colors hover:border-[#FF2A5F]/40 hover:text-white cursor-pointer"
      >
        <svg className="h-4 w-4 fill-current" viewBox="0 0 24 24">
          <path d="M12 0C5.37 0 0 5.37 0 12c0 5.31 3.435 9.795 8.205 11.385.6.105.825-.255.825-.57 0-.285-.015-1.23-.015-2.235-3.015.555-3.795-.735-4.035-1.41-.135-.345-.72-1.41-1.23-1.695-.42-.225-1.02-.78-.015-.795.945-.015 1.62.87 1.845 1.23 1.08 1.815 2.805 1.305 3.495.99.105-.78.42-1.305.765-1.605-2.67-.3-5.46-1.335-5.46-5.925 0-1.305.465-2.385 1.23-3.225-.12-.3-.54-1.53.12-3.18 0 0 1.005-.315 3.3 1.23.96-.27 1.98-.405 3-.405s2.04.135 3 .405c2.295-1.56 3.3-1.23 3.3-1.23.66 1.65.24 2.88.12 3.18.765.84 1.23 1.905 1.23 3.225 0 4.605-2.805 5.625-5.475 5.925.435.375.81 1.095.81 2.22 0 1.605-.015 2.895-.015 3.3 0 .315.225.69.825.57A12.02 12.02 0 0024 12c0-6.63-5.37-12-12-12z" />
        </svg>
        <span>Sign up with GitHub</span>
      </button>

      {/* Switch to Login */}
      <div className="mt-6 text-center text-xs text-zinc-400">
        Already have an account?{" "}
        <Link href="/login" className="font-semibold text-[#FF2A5F] hover:underline">
          Sign in
        </Link>
      </div>
    </div>
  );
}
