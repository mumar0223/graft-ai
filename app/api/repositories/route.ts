import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { autoRegisterRepositoryWebhook, AutoRegisterWebhookResult } from "@/lib/github/webhook-registrar";

export async function GET() {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Strictly user-centric query
  const repositories = await prisma.repository.findMany({
    where: { userId: session.user.id },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ repositories });
}

export async function POST(req: Request) {
  const session = await getVerifiedSession();

  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const { name, fullName, githubRepoId, defaultBranch, language } = body;

    if (!name || !fullName) {
      return NextResponse.json(
        { error: "Repository name and fullName are required." },
        { status: 400 }
      );
    }

    // Check if repository already connected by this user
    const existing = await prisma.repository.findFirst({
      where: {
        userId: session.user.id,
        fullName,
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "Repository is already connected to your account.", repository: existing },
        { status: 409 }
      );
    }

    // Connect repository strictly under this user
    const repo = await prisma.repository.create({
      data: {
        userId: session.user.id,
        name,
        fullName,
        githubRepoId: githubRepoId ? String(githubRepoId) : null,
        defaultBranch: defaultBranch || "main",
        language: language || "TypeScript",
        scanEnabled: true,
        scanFrequency: "nightly",
        scanHour: 2,
        healthScore: 95,
      },
    });

    // Autonomously register GitHub webhook using the connected user's access token
    let webhookRegistration: AutoRegisterWebhookResult | null = null;
    try {
      const userRecord = await prisma.user.findUnique({
        where: { id: session.user.id },
        select: { githubAccessToken: true },
      });

      if (userRecord?.githubAccessToken) {
        webhookRegistration = await autoRegisterRepositoryWebhook({
          repoFullName: repo.fullName,
          githubAccessToken: userRecord.githubAccessToken,
        });
      }
    } catch (whErr) {
      console.warn("[Repositories] Non-fatal webhook auto-registration notice:", whErr);
    }

    return NextResponse.json({
      repository: repo,
      success: true,
      webhook: webhookRegistration,
    }, { status: 201 });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : "Failed to import repository.";
    console.error("Error creating repository:", err);
    return NextResponse.json(
      { error: errorMsg },
      { status: 500 }
    );
  }
}

