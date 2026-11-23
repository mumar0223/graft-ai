import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { hashPassword, createSession } from "@/lib/auth/session";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { name, email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    if (password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    // Check if user already exists
    const existing = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (existing) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const passwordHash = hashPassword(password);

    // Create user in Neon PostgreSQL
    const user = await prisma.user.create({
      data: {
        name: name?.trim() || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        passwordHash,
      },
      select: {
        id: true,
        name: true,
        email: true,
        avatarUrl: true,
        createdAt: true,
      },
    });

    // Create session (persists to DB, updates in-memory cache, and sets cookie)
    const { session } = await createSession(
      user.id,
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined
    );

    return NextResponse.json({
      success: true,
      user,
      session: { id: session.id, expiresAt: session.expiresAt },
    });
  } catch (error: unknown) {
    logSafeError("Signup error", error);
    const errInfo = (error && typeof error === "object" ? error : {}) as { message?: unknown; code?: unknown };
    const msg = typeof errInfo.message === "string" ? errInfo.message : "";
    const code = typeof errInfo.code === "string" ? errInfo.code : undefined;

    if (
      code === "P1000" ||
      code === "P1001" ||
      code === "P1002" ||
      code === "P1003" ||
      code === "P1008" ||
      code === "P1017" ||
      msg.includes("Can't reach database") ||
      msg.includes("database server") ||
      msg.includes("invocation") ||
      msg.includes("TURBOPACK") ||
      msg.includes("prisma") ||
      msg.includes("ETIMEDOUT") ||
      msg.includes("ECONNREFUSED") ||
      msg.includes("ENOTFOUND")
    ) {
      return NextResponse.json(
        { error: "Unable to connect to the database server. Please check your network connection or Neon database status and try again." },
        { status: 503 }
      );
    }

    if (msg.includes(":\\") || msg.includes(":/") || msg.includes(".next") || msg.includes("node_modules")) {
      return NextResponse.json(
        { error: "An unexpected server error occurred during registration. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error during registration." },
      { status: 500 }
    );
  }
}
