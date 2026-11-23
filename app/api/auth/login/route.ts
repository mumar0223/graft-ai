import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { verifyPassword, createSession } from "@/lib/auth/session";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: "Email and password are required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user || !user.passwordHash) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    const isValid = verifyPassword(password, user.passwordHash);
    if (!isValid) {
      return NextResponse.json(
        { error: "Invalid email or password." },
        { status: 401 }
      );
    }

    // Provision new verified session
    const { session } = await createSession(
      user.id,
      req.headers.get("x-forwarded-for") || undefined,
      req.headers.get("user-agent") || undefined
    );

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
        githubUsername: user.githubUsername,
      },
      session: { id: session.id, expiresAt: session.expiresAt },
    });
  } catch (error: unknown) {
    logSafeError("Login error", error);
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
        { error: "An unexpected server error occurred during login. Please try again." },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { error: "Internal server error during login." },
      { status: 500 }
    );
  }
}
