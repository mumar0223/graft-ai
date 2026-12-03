import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { logSafeError } from "@/lib/http/safe-error";

export const dynamic = "force-dynamic";

/**
 * Sidebar Archaeologist history for one repository. Every conversation belongs to
 * exactly one repository, so the list is always scoped by the verified user and the
 * requested repository together.
 */
export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const repositoryId = new URL(req.url).searchParams.get("repositoryId");
  if (!repositoryId) {
    return NextResponse.json({ error: "repositoryId is required" }, { status: 400 });
  }

  try {
    const conversations = await prisma.conversation.findMany({
      where: { userId: session.user.id, repositoryId },
      select: {
        id: true,
        title: true,
        repositoryId: true,
        createdAt: true,
        updatedAt: true,
        repository: { select: { name: true } },
        _count: { select: { messages: true } },
      },
      orderBy: { updatedAt: "desc" },
    });

    return NextResponse.json({
      conversations: conversations.map((c) => ({
        id: c.id,
        title: c.title,
        repositoryId: c.repositoryId,
        repositoryName: c.repository.name,
        updatedAt: c.updatedAt.toISOString(),
        createdAt: c.createdAt.toISOString(),
        messageCount: c._count.messages,
      })),
    });
  } catch (err: unknown) {
    logSafeError("Failed to fetch sidebar conversations", err);
    return NextResponse.json({ error: "Failed to fetch conversations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await req.json().catch(() => ({}))) as { title?: unknown; repositoryId?: unknown };
    const repositoryId = typeof body.repositoryId === "string" ? body.repositoryId : "";
    if (!repositoryId) {
      return NextResponse.json({ error: "repositoryId is required" }, { status: 400 });
    }

    // The repository must belong to the caller before a conversation can point at it.
    const ownedRepo = await prisma.repository.findFirst({
      where: { id: repositoryId, userId: session.user.id },
      select: { id: true },
    });
    if (!ownedRepo) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const conv = await prisma.conversation.create({
      data: {
        userId: session.user.id,
        repositoryId: ownedRepo.id,
        title: typeof body.title === "string" && body.title.trim() ? body.title.trim().slice(0, 120) : "New Conversation",
      },
      select: { id: true, title: true, repositoryId: true, createdAt: true, updatedAt: true },
    });

    return NextResponse.json({ conversation: conv });
  } catch (err: unknown) {
    logSafeError("Failed to create sidebar conversation", err);
    return NextResponse.json({ error: "Failed to create conversation" }, { status: 500 });
  }
}
