import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const repositoryId = searchParams.get("repositoryId");

  try {
    const conversations = await prisma.conversation.findMany({
      where: {
        userId: session.user.id,
        ...(repositoryId ? { repositoryId } : {}),
      },
      include: {
        repository: {
          select: { name: true },
        },
        _count: {
          select: { messages: true },
        },
      },
      orderBy: { updatedAt: "desc" },
    });

    const formatted = conversations.map((c) => ({
      id: c.id,
      title: c.title,
      repositoryId: c.repositoryId,
      repositoryName: c.repository?.name || null,
      updatedAt: c.updatedAt.toISOString(),
      createdAt: c.createdAt.toISOString(),
      messageCount: c._count.messages,
    }));

    return NextResponse.json({ conversations: formatted });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to fetch conversations" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { title, repositoryId } = await req.json();

    const conv = await prisma.conversation.create({
      data: {
        userId: session.user.id,
        title: title || "New Conversation",
        repositoryId: repositoryId || null,
      },
    });

    return NextResponse.json({ conversation: conv });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || "Failed to create conversation" }, { status: 500 });
  }
}

