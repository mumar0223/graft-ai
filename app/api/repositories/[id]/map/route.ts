import { NextRequest, NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runCodebaseDoctor } from "@/lib/ai/codebase-doctor";
import { logSafeError } from "@/lib/http/safe-error";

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
    const repository = await prisma.repository.findFirst({
      where: {
        id,
        userId: session.user.id,
      },
      include: {
        findings: {
          select: {
            filePath: true,
            symbolName: true,
            lineNumber: true,
          },
        },
      },
    });

    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { githubAccessToken: true },
    });

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get("refresh") === "true";

    // Detect if previous data was the old static mock, hairball graph, or missing 3D coordinates
    const savedNodes = (repository.architectureGraph as any)?.nodes;
    const isOldMock =
      !savedNodes ||
      !Array.isArray(savedNodes) ||
      savedNodes.length < 15 ||
      savedNodes.some((n: any) => n.name === ".gitignore" || n.name === "checkout.tsx" || n.z === undefined);

    // 1. If already cached in PostgreSQL and not old mock, return saved JSON
    if (repository.architectureGraph && repository.fileTree && !forceRefresh && !isOldMock) {
      return NextResponse.json({
        graph: repository.architectureGraph,
        fileTree: repository.fileTree,
        healthScore: repository.healthScore,
        cached: true,
      });
    }

    // 2. Otherwise run authentic AI Codebase Doctor (GitHub API & Real Files)
    const doctorResult = await runCodebaseDoctor({
      repositoryId: repository.id,
      repoName: repository.name,
      fullName: repository.fullName,
      language: repository.language || "TypeScript",
      defaultBranch: repository.defaultBranch,
      githubAccessToken: user?.githubAccessToken,
      knownDeprecations: repository.findings.map((f) => ({
        filePath: f.filePath,
        symbolName: f.symbolName,
        line: f.lineNumber,
      })),
    });

    // 3. Persist real architecture data to PostgreSQL
    await prisma.repository.update({
      where: { id: repository.id },
      data: {
        architectureGraph: {
          nodes: doctorResult.nodes,
          edges: doctorResult.edges,
        } as any,
        fileTree: doctorResult.fileTree as any,
        healthScore: doctorResult.healthScore,
        lastScanAt: new Date(),
      },
    });

    return NextResponse.json({
      graph: {
        nodes: doctorResult.nodes,
        edges: doctorResult.edges,
      },
      fileTree: doctorResult.fileTree,
      healthScore: doctorResult.healthScore,
      cached: false,
    });
  } catch (err: unknown) {
    logSafeError("Failed to load repository map", err);
    return NextResponse.json(
      { error: "Failed to load architecture map" },
      { status: 500 }
    );
  }
}
