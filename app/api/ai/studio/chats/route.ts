import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const conversations = await prisma.agentStudioConversation.findMany({
      where: {
        userId: session.user.id,
      },
      include: {
        _count: {
          select: { messages: true },
        },
      },
      orderBy: [
        { pinned: "desc" },
        { updatedAt: "desc" },
      ],
    });

    const formatted = conversations.map((c) => ({
      id: c.id,
      title: c.title,
      pinned: c.pinned,
      updatedAt: c.updatedAt.toISOString(),
      createdAt: c.createdAt.toISOString(),
      messageCount: c._count.messages,
    }));

    return NextResponse.json({ conversations: formatted });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to fetch Agent Studio sessions" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const { title = "New Agent Studio Session" } = body;

    const conv = await prisma.agentStudioConversation.create({
      data: {
        userId: session.user.id,
        title,
      },
    });

    return NextResponse.json({ conversation: conv });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to create Agent Studio session" },
      { status: 500 }
    );
  }
}

