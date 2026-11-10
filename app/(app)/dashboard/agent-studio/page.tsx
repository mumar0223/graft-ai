import { redirect } from "next/navigation";
import { getVerifiedSession } from "@/lib/auth/session";
import { AgentStudioView } from "@/components/agent-studio/agent-studio-view";
import type { Metadata } from "next";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Agent Studio | Graft Modernization Ops",
  description:
    "Autonomous multi-agent modernization studio with in-chat AST auditor, dependency blast radius, and PR synthesis.",
};

interface AgentStudioPageProps {
  searchParams: Promise<{ chatId?: string }>;
}

export default async function AgentStudioPage({ searchParams }: AgentStudioPageProps) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    redirect("/login");
  }

  const { chatId } = await searchParams;

  return (
    <div className="flex-1 h-full w-full overflow-hidden flex flex-col min-h-0">
      <AgentStudioView initialChatId={chatId} />
    </div>
  );
}
