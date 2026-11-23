import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { redactInteractiveUiForClient } from "@/lib/ai/pr-confirmation-types";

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
    const conversation = await prisma.agentStudioConversation.findUnique({
      where: { id },
      include: {
        messages: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!conversation || conversation.userId !== session.user.id) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const formattedMessages = conversation.messages.map((m) => {
      let parsedToolCalls = [];
      let parsedSubAgentTabs = [];
      let parsedInteractiveUi = null;
      let parsedThinking = null;

      try {
        if (m.toolCalls) parsedToolCalls = JSON.parse(m.toolCalls);
      } catch {}
      try {
        if (m.subAgentData) parsedSubAgentTabs = JSON.parse(m.subAgentData);
      } catch {}
      try {
        if (m.interactiveUi) parsedInteractiveUi = JSON.parse(m.interactiveUi);
      } catch {}
      try {
        if (m.thinking) parsedThinking = JSON.parse(m.thinking);
      } catch {}

      return {
        id: m.id,
        role: m.role as "user" | "assistant" | "system",
        content: m.content,
        thinking: parsedThinking,
        toolCalls: parsedToolCalls,
        subAgentTabs: parsedSubAgentTabs,
        // PR approval cards keep file contents server-side only.
        interactiveUi: redactInteractiveUiForClient(parsedInteractiveUi),
        createdAt: m.createdAt.toISOString(),
      };
    });

    return NextResponse.json({
      conversation: {
        id: conversation.id,
        title: conversation.title,
        pinned: conversation.pinned,
        messages: formattedMessages,
      },
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to load Agent Studio session" },
      { status: 500 }
    );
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
    const { title, pinned } = body;

    const existing = await prisma.agentStudioConversation.findUnique({
      where: { id },
    });

    if (!existing) {
      // Idempotent delete: already removed or never existed in DB
      return NextResponse.json({ success: true, message: "Already removed" });
    }

    if (existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    const updated = await prisma.agentStudioConversation.update({
      where: { id },
      data: {
        ...(typeof title === "string" ? { title: title.trim() } : {}),
        ...(typeof pinned === "boolean" ? { pinned } : {}),
      },
    });

    return NextResponse.json({ conversation: updated });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to update session" },
      { status: 500 }
    );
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
    const existing = await prisma.agentStudioConversation.findUnique({
      where: { id },
    });

    if (!existing) {
      // Idempotent delete: already removed or never existed in DB
      return NextResponse.json({ success: true, message: "Already removed" });
    }

    if (existing.userId !== session.user.id) {
      return NextResponse.json({ error: "Session not found" }, { status: 404 });
    }

    await prisma.agentStudioConversation.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to delete session" },
      { status: 500 }
    );
  }
}

