import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { parseInteractiveUi, redactInteractiveUiForClient } from "@/lib/ai/pr-confirmation-types";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;
  // A chat opens only inside the repository it belongs to.
  const repositoryId = new URL(req.url).searchParams.get("repositoryId");
  if (!repositoryId) {
    return NextResponse.json({ error: "repositoryId is required" }, { status: 400 });
  }

  try {
    // Ownership, chat ID, and repository are matched in one query, so a chat from
    // another user or another repository is simply not found.
    const conversation = await prisma.conversation.findFirst({
      where: { id, userId: session.user.id, repositoryId },
      select: {
        id: true,
        title: true,
        repositoryId: true,
        messages: {
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            role: true,
            content: true,
            thinking: true,
            toolCalls: true,
            subAgentData: true,
            interactiveUi: true,
            createdAt: true,
          },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const formattedMessages = conversation.messages.map((m) => {
      let parsedToolCalls = [];
      let parsedSubAgentTabs = [];
      try {
        if (m.toolCalls) parsedToolCalls = JSON.parse(m.toolCalls);
      } catch {}
      try {
        if (m.subAgentData) parsedSubAgentTabs = JSON.parse(m.subAgentData);
      } catch {}

      return {
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
        thinking: m.thinking,
        toolCalls: parsedToolCalls,
        subAgentTabs: parsedSubAgentTabs,
        // Same card shape as Agent Studio; file contents stay server-side.
        interactiveUi: redactInteractiveUiForClient(parseInteractiveUi(m.interactiveUi)),
        createdAt: m.createdAt.toISOString(),
      };
    });

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        repositoryId: conversation.repositoryId,
        messages: formattedMessages,
      },
    });
  } catch (err: unknown) {
    return NextResponse.json({ error: "Failed to load conversation" }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    // Scoped delete: only the caller's own conversation can be removed. Deleting a
    // missing or foreign ID is a no-op, so the call stays idempotent.
    await prisma.conversation.deleteMany({
      where: { id, userId: session.user.id },
    });

    return NextResponse.json({ success: true });
  } catch (err: unknown) {
    return NextResponse.json({ error: "Failed to delete conversation" }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const body = await req.json();
    const { title } = body;

    const existing = await prisma.conversation.findFirst({
      where: { id, userId: session.user.id },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const updated = await prisma.conversation.update({
      where: { id: existing.id },
      data: {
        ...(typeof title === "string" && title.trim() ? { title: title.trim().slice(0, 120) } : {}),
      },
      select: { id: true, title: true, repositoryId: true, updatedAt: true },
    });

    return NextResponse.json({ conversation: updated });
  } catch (err: unknown) {
    return NextResponse.json(
      { error: "Failed to update conversation" },
      { status: 500 }
    );
  }
}

