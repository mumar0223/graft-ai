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

  try {
    const conversation = await prisma.conversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!conversation) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    if (conversation.userId !== session.user.id) {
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
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to load conversation" }, { status: 500 });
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
    const conversation = await prisma.conversation.findUnique({
      where: { id },
    });

    if (!conversation) {
      // Idempotent delete: already removed or never existed in DB
      return NextResponse.json({ success: true, message: "Already removed" });
    }

    if (conversation.userId !== session.user.id) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    await prisma.conversation.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to delete conversation" }, { status: 500 });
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

    const existing = await prisma.conversation.findUnique({
      where: { id },
    });

    if (!existing) {
      // Idempotent: already removed or never existed
      return NextResponse.json({ success: true, message: "Already removed" });
    }

    if (existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Conversation not found" }, { status: 404 });
    }

    const updated = await prisma.conversation.update({
      where: { id },
      data: {
        ...(typeof title === "string" ? { title: title.trim() } : {}),
      },
    });

    return NextResponse.json({ conversation: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update conversation" },
      { status: 500 }
    );
  }
}

