import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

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

    if (!conversation || conversation.userId !== session.user.id) {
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

    if (!conversation || conversation.userId !== session.user.id) {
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

