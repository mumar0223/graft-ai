import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";
import { getVertexModel } from "@/lib/ai/vertex-client";
import { generateText } from "ai";
import { logSafeError } from "@/lib/http/safe-error";

export async function POST(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { findingId } = await req.json();

    if (!findingId) {
      return NextResponse.json({ error: "findingId required" }, { status: 400 });
    }

    const finding = await prisma.deprecationFinding.findUnique({
      where: { id: findingId },
      include: { repository: true },
    });

    if (!finding || finding.userId !== session.user.id) {
      return NextResponse.json({ error: "Finding not found or access denied" }, { status: 404 });
    }

    const model = getVertexModel();
    const prompt = `You are Graft's Modernization Synthesizer.
Modernize the following legacy or deprecated code for ${finding.repository.fullName}.
File: ${finding.filePath}
Symbol: ${finding.symbolName}
Original Code:
${finding.originalCode || `"${finding.symbolName}": "${finding.deprecatedInVersion}"`}

Target replacement version / modern syntax:
${finding.replacementSymbol || "latest stable"}

Generate the modernized code replacement snippet. Output ONLY the replacement code lines, with no markdown code fences and no conversational explanation.`;

    const { text } = await generateText({
      model,
      prompt,
      temperature: 0.1,
    });

    const proposedCode = text.trim();

    const updated = await prisma.deprecationFinding.update({
      where: { id: findingId },
      data: {
        proposedCode,
        status: "PATCHED",
      },
    });

    return NextResponse.json({
      success: true,
      finding: updated,
    });
  } catch (err: unknown) {
    logSafeError("Synthesize error", err);
    return NextResponse.json(
      { error: "Failed to synthesize patch with AI." },
      { status: 500 }
    );
  }
}
