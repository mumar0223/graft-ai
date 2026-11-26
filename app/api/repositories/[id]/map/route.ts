import { NextRequest, NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { runCodebaseDoctor } from "@/lib/ai/codebase-doctor";
import { logSafeError } from "@/lib/http/safe-error";

interface SavedNode {
  name?: string;
  z?: unknown;
}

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
      where: { id, userId: session.user.id },
      select: {
        id: true,
        name: true,
        fullName: true,
        language: true,
        defaultBranch: true,
        healthScore: true,
        lastScanAt: true,
        architectureGraph: true,
        fileTree: true,
      },
    });

    if (!repository) {
      return NextResponse.json({ error: "Repository not found" }, { status: 404 });
    }

    // Health is shown only after a sweep actually scanned the repository.
    const healthScore = repository.lastScanAt ? repository.healthScore : null;

    const url = new URL(req.url);
    const forceRefresh = url.searchParams.get("refresh") === "true";

    // Regenerate graphs that are empty, from the old static mock, or missing 3D coordinates.
    const graph = repository.architectureGraph as { nodes?: unknown } | null;
    const savedNodes = Array.isArray(graph?.nodes) ? (graph.nodes as SavedNode[]) : null;
    const isOldMock =
      !savedNodes ||
      savedNodes.length === 0 ||
      savedNodes.some((n) => n.name === ".gitignore" || n.name === "checkout.tsx" || n.z === undefined);

    // 1. Cached graph
    if (repository.architectureGraph && repository.fileTree && !forceRefresh && !isOldMock) {
      return NextResponse.json({
        graph: repository.architectureGraph,
        fileTree: repository.fileTree,
        healthScore,
        cached: true,
      });
    }

    // 2. Build the graph from the real GitHub tree
    const [user, findings] = await Promise.all([
      prisma.user.findUnique({
        where: { id: session.user.id },
        select: { githubAccessToken: true },
      }),
      prisma.deprecationFinding.findMany({
        where: { repositoryId: repository.id, userId: session.user.id },
        select: { filePath: true, symbolName: true, lineNumber: true },
      }),
    ]);

    const doctorResult = await runCodebaseDoctor({
      repositoryId: repository.id,
      repoName: repository.name,
      fullName: repository.fullName,
      language: repository.language || "TypeScript",
      defaultBranch: repository.defaultBranch,
      githubAccessToken: user?.githubAccessToken,
      knownDeprecations: findings.map((f) => ({
        filePath: f.filePath,
        symbolName: f.symbolName,
        line: f.lineNumber,
      })),
    });

    // 3. Save the graph only. Opening the map is not a scan, so health and
    //    lastScanAt are left to the pipeline's Stage 2.
    if (doctorResult.treeRead) {
      await prisma.repository.update({
        where: { id: repository.id },
        data: {
          architectureGraph: {
            nodes: doctorResult.nodes,
            edges: doctorResult.edges,
          } as unknown as Prisma.InputJsonValue,
          fileTree: doctorResult.fileTree as unknown as Prisma.InputJsonValue,
        },
        select: { id: true },
      });
    }

    return NextResponse.json({
      graph: {
        nodes: doctorResult.nodes,
        edges: doctorResult.edges,
      },
      fileTree: doctorResult.fileTree,
      healthScore,
      treeRead: doctorResult.treeRead,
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
