import { cache } from "react";
import { cookies } from "next/headers";
import { unstable_rethrow } from "next/navigation";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import type { User, Session } from "@prisma/client";

export const SESSION_COOKIE_NAME = "graft_session_token";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 7; // 7 days

// -------------------------------------------------------------
// Layer 1: Fast In-Memory Cache for Verified Sessions
// -------------------------------------------------------------

interface CachedSession {
  user: Omit<User, "passwordHash">;
  session: Session;
  cachedAt: number;
}

// In-memory cache map keyed by sessionToken
const sessionCache = new Map<string, CachedSession>();
const CACHE_TTL_MS = 1000 * 60 * 5; // 5 minutes TTL

export function getCachedSession(token: string): CachedSession | null {
  const cached = sessionCache.get(token);
  if (!cached) return null;

  if (Date.now() - cached.cachedAt > CACHE_TTL_MS) {
    sessionCache.delete(token);
    return null;
  }

  if (new Date(cached.session.expiresAt).getTime() <= Date.now()) {
    sessionCache.delete(token);
    return null;
  }

  return cached;
}

export function setCachedSession(
  token: string,
  user: Omit<User, "passwordHash">,
  session: Session
) {
  sessionCache.set(token, {
    user,
    session,
    cachedAt: Date.now(),
  });
}

export function invalidateCachedSession(token: string) {
  sessionCache.delete(token);
}

// -------------------------------------------------------------
// Cryptographic Password Hashing & Verification
// -------------------------------------------------------------

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto
    .pbkdf2Sync(password, salt, 10000, 64, "sha512")
    .toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, combinedHash: string): boolean {
  try {
    const [salt, originalHash] = combinedHash.split(":");
    if (!salt || !originalHash) return false;
    const testHash = crypto
      .pbkdf2Sync(password, salt, 10000, 64, "sha512")
      .toString("hex");
    return crypto.timingSafeEqual(
      Buffer.from(testHash, "hex"),
      Buffer.from(originalHash, "hex")
    );
  } catch {
    return false;
  }
}

// -------------------------------------------------------------
// Session Creation & Invalidation
// -------------------------------------------------------------

export async function createSession(
  userId: string,
  ipAddress?: string,
  userAgent?: string
): Promise<{ session: Session; token: string }> {
  const token = crypto.randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + SESSION_DURATION_MS);

  // 1. Persist session to PostgreSQL DB via Prisma
  const session = await prisma.session.create({
    data: {
      sessionToken: token,
      userId,
      expiresAt,
      ipAddress: ipAddress || null,
      userAgent: userAgent || null,
    },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          avatarUrl: true,
          githubId: true,
          githubUsername: true,
          githubAccessToken: true,
          bio: true,
          settings: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  // 2. Populate fast in-memory Layer 1 Cache
  setCachedSession(token, session.user, session);

  // 3. Set secure HTTP-only cookie
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });

  return { session, token };
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

  if (token) {
    // Invalidate Layer 1 Cache
    invalidateCachedSession(token);

    // Delete from PostgreSQL Database
    try {
      await prisma.session.deleteMany({
        where: { sessionToken: token },
      });
    } catch (err) {
      console.error(
        "Error deleting session row:",
        err instanceof Error ? err.name : "UnknownError",
      );
    }

    // Clear Cookie
    cookieStore.delete(SESSION_COOKIE_NAME);
  }
}

// -------------------------------------------------------------
// Dual-Layer getVerifiedSession() Helper
// -------------------------------------------------------------

export type VerifiedSessionResult =
  | {
      isAuthenticated: true;
      user: Omit<User, "passwordHash">;
      session: Session;
    }
  | {
      isAuthenticated: false;
      user: null;
      session?: null;
    };

/**
 * Verified session for the current request. Wrapped in React `cache()` so the
 * dashboard layout and page share one lookup per server render instead of each
 * querying the session. Outside a React server render (route handlers) it runs
 * on every call.
 */
export const getVerifiedSession: () => Promise<VerifiedSessionResult> = cache(verifySession);

async function verifySession(): Promise<VerifiedSessionResult> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;

    if (!token) {
      return { isAuthenticated: false, user: null };
    }

    // Check Layer 1: Fast in-memory cache
    const cached = getCachedSession(token);
    if (cached) {
      return {
        isAuthenticated: true,
        user: cached.user,
        session: cached.session,
      };
    }

    // Check Layer 2: PostgreSQL Database validation
    const dbSession = await prisma.session.findUnique({
      where: { sessionToken: token },
      include: {
        user: {
          select: {
            id: true,
            name: true,
            email: true,
            avatarUrl: true,
            githubId: true,
            githubUsername: true,
            githubAccessToken: true,
            bio: true,
            settings: true,
            createdAt: true,
            updatedAt: true,
          },
        },
      },
    });

    // If session missing in DB or expired
    if (!dbSession || new Date(dbSession.expiresAt).getTime() <= Date.now()) {
      invalidateCachedSession(token);
      cookieStore.delete(SESSION_COOKIE_NAME);
      return { isAuthenticated: false, user: null };
    }

    // If cache was a miss, backfill Layer 1 Cache
    if (!cached) {
      setCachedSession(token, dbSession.user, dbSession);
    }

    return {
      isAuthenticated: true,
      user: dbSession.user,
      session: dbSession,
    };
  } catch (error) {
    // Let Next.js control-flow signals (dynamic rendering bailout, redirect, notFound) propagate.
    unstable_rethrow(error);
    // Log only the error class; raw Prisma messages can contain database hostnames.
    console.error(
      "Failed to verify dual-layer session:",
      error instanceof Error ? error.name : "UnknownError",
    );
    return { isAuthenticated: false, user: null };
  }
}
