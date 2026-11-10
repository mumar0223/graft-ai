import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/auth/session";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const session = await getVerifiedSession();
  if (!session.isAuthenticated || !session.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();

  // Navigation pages list for search
  const NAVIGATION_ROUTES = [
    {
      title: "Dashboard Overview",
      category: "Navigation",
      url: "/dashboard",
      description: "Real-time health telemetry and AST sweep progress",
    },
    {
      title: "Connect Repositories",
      category: "Navigation",
      url: "/dashboard/connect",
      description: "Link GitHub repositories and manage personal tokens",
    },
    {
      title: "Codebase Map",
      category: "Navigation",
      url: "/dashboard/codebase-map",
      description: "Interactive AST dependency topology and architecture",
    },
    {
      title: "Nightly Automations",
      category: "Navigation",
      url: "/dashboard/automations",
      description: "Cron execution schedules and autonomous sweep runners",
    },
    {
      title: "Migration Studio",
      category: "Navigation",
      url: "/dashboard/migration-studio",
      description: "Side-by-side interactive codemod and unified diff studio",
    },
    {
      title: "Developer Profile",
      category: "Navigation",
      url: "/dashboard/profile",
      description: "Manage avatar, GitHub OAuth bindings, and personal credentials",
    },
    {
      title: "Settings & Appearance",
      category: "Navigation",
      url: "/dashboard/settings",
      description: "Theme appearance, color accent palette, and sandbox controls",
    },
  ];

  if (!q) {
    // Return empty state or popular navigation routes
    return NextResponse.json({
      repositories: [],
      findings: [],
      navigation: NAVIGATION_ROUTES.slice(0, 4),
    });
  }

  try {
    const [repositories, findings] = await Promise.all([
      // Only fetch connected repositories belonging to the logged-in user
      prisma.repository.findMany({
        where: {
          userId: session.user.id,
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { fullName: { contains: q, mode: "insensitive" } },
            { language: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          name: true,
          fullName: true,
          language: true,
          healthScore: true,
          outdatedDepsCount: true,
          deprecatedApisCount: true,
        },
        take: 6,
      }),

      // Fetch user's flagged deprecation findings
      prisma.deprecationFinding.findMany({
        where: {
          userId: session.user.id,
          OR: [
            { symbolName: { contains: q, mode: "insensitive" } },
            { filePath: { contains: q, mode: "insensitive" } },
            { replacementSymbol: { contains: q, mode: "insensitive" } },
          ],
        },
        select: {
          id: true,
          symbolName: true,
          filePath: true,
          replacementSymbol: true,
          status: true,
          repositoryId: true,
          repository: {
            select: {
              name: true,
            },
          },
        },
        take: 6,
      }),
    ]);

    // Filter navigation routes matching the query
    const filteredNav = NAVIGATION_ROUTES.filter(
      (nav) =>
        nav.title.toLowerCase().includes(q.toLowerCase()) ||
        nav.description.toLowerCase().includes(q.toLowerCase())
    );

    return NextResponse.json({
      repositories,
      findings,
      navigation: filteredNav,
    });
  } catch (err: any) {
    console.error("Search API error:", err);
    return NextResponse.json(
      { error: "Failed to perform database search" },
      { status: 500 }
    );
  }
}

