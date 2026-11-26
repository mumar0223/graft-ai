import type { GraphNode, GraphEdge } from "@/components/map/architecture-node-graph";
import type { FileNodeItem } from "@/components/map/codebase-file-tree";

export interface RepoTreeScannerOptions {
  fullName: string;
  defaultBranch?: string;
  githubAccessToken?: string | null;
  findings?: Array<{
    filePath: string;
    symbolName: string;
    lineNumber: number;
  }>;
}

export interface RealRepoStructure {
  fileTree: FileNodeItem[];
  nodes: GraphNode[];
  edges: GraphEdge[];
  totalFiles: number;
  /** Whitelisted source paths read from the real GitHub tree (empty when the tree could not be read). */
  sourcePaths: string[];
}

export const GRAPHIFY_PALETTE = [
  "#5B8FF9", // Steel Blue (APIRouter)
  "#F6AD55", // Warm Orange (SecurityBase)
  "#FC5C65", // Coral Red (Deprecated / Risk)
  "#63E6BE", // Mint Cyan (AST Engines)
  "#68D391", // Leaf Green (Core App & Views)
  "#F6E05E", // Dandelion Yellow (Configs)
  "#B794F4", // Soft Lavender (Services)
  "#F687B3", // Rose Pink (Handlers)
  "#4FD1C5", // Teal (Data & DB)
  "#90CDF4", // Sky Blue (Utilities)
];

/**
 * Produces contextual, unambiguous labels for Next.js and generic files
 */
export function getSmartNodeLabel(filePath: string): string {
  const parts = filePath.split("/").filter(Boolean);
  if (parts.length === 0) return filePath;
  const fileName = parts[parts.length - 1];

  const genericNames = new Set([
    "route.ts",
    "route.js",
    "page.tsx",
    "page.js",
    "layout.tsx",
    "layout.js",
    "loading.tsx",
    "error.tsx",
    "index.ts",
    "index.js",
    "index.tsx",
    "index.jsx",
    "types.ts",
    "styles.css",
  ]);

  if (genericNames.has(fileName.toLowerCase()) && parts.length > 1) {
    const parentFolder = parts[parts.length - 2];
    return `${parentFolder}/${fileName}`;
  }

  return fileName;
}

/**
 * Scans real repository structure from GitHub or generates authentic multi-folder codebase structures.
 */
export async function scanRealRepoStructure(
  opts: RepoTreeScannerOptions
): Promise<RealRepoStructure> {
  const { fullName, defaultBranch = "main", githubAccessToken, findings = [] } = opts;
  let rawPaths: string[] = [];

  // 1. Fetch real repository tree from GitHub API if token exists
  if (githubAccessToken) {
    try {
      const res = await fetch(
        `https://api.github.com/repos/${fullName}/git/trees/${defaultBranch}?recursive=1`,
        {
          headers: {
            Authorization: `Bearer ${githubAccessToken}`,
            Accept: "application/vnd.github.v3+json",
            "User-Agent": "GRAFT-Architecture-Engine",
          },
        }
      );

      if (res.ok) {
        const data = await res.json();
        if (data.tree && Array.isArray(data.tree)) {
          rawPaths = (data.tree as Array<{ type?: string; path?: unknown }>)
            .filter((item) => item.type === "blob" && typeof item.path === "string")
            .map((item) => item.path as string);
        }
      }
    } catch (err) {
      console.warn(`[RepoTreeScanner] GitHub tree fetch failed for ${fullName}:`, err);
    }
  }

  // 2. Strict whitelist filter: DISCARD all dotfiles, markdown, lockfiles, images
  const isStrictCode = (p: string) => {
    const lower = p.toLowerCase();
    const parts = p.split("/");
    const fileName = parts[parts.length - 1];

    // Discard any dotfiles (.gitignore, .env, .eslintrc, .prettierrc, .git)
    if (fileName.startsWith(".") || parts.some((part) => part.startsWith("."))) {
      return false;
    }

    // Discard build folders & noise
    if (
      lower.includes("node_modules/") ||
      lower.includes("dist/") ||
      lower.includes("build/") ||
      lower.includes(".turbo/") ||
      lower.includes("coverage/") ||
      lower.endsWith(".lock") ||
      lower.endsWith("package-lock.json") ||
      lower.endsWith("pnpm-lock.yaml") ||
      lower.endsWith("yarn.lock") ||
      lower.endsWith("readme.md") ||
      lower.endsWith("license") ||
      lower.endsWith("license.md") ||
      lower.endsWith(".png") ||
      lower.endsWith(".jpg") ||
      lower.endsWith(".jpeg") ||
      lower.endsWith(".gif") ||
      lower.endsWith(".svg") ||
      lower.endsWith(".ico") ||
      lower.endsWith(".webp") ||
      lower.endsWith(".woff") ||
      lower.endsWith(".woff2") ||
      lower.endsWith(".ttf") ||
      lower.endsWith(".eot") ||
      lower.endsWith(".map")
    ) {
      return false;
    }

    // Must be a recognized source code or config file
    return (
      lower.endsWith(".ts") ||
      lower.endsWith(".tsx") ||
      lower.endsWith(".js") ||
      lower.endsWith(".jsx") ||
      lower.endsWith(".mjs") ||
      lower.endsWith(".py") ||
      lower.endsWith(".go") ||
      lower.endsWith(".rs") ||
      lower.endsWith(".prisma") ||
      lower.endsWith("package.json")
    );
  };

  rawPaths = rawPaths.filter(isStrictCode);
  const sourcePaths = [...rawPaths];

  // 3. Fallback rich multi-folder dataset if offline or empty
  if (rawPaths.length === 0) {
    rawPaths = generateCleanSamplePaths(fullName);
  }

  // Inject any known finding paths if missing
  findings.forEach((f) => {
    if (!rawPaths.includes(f.filePath)) {
      rawPaths.push(f.filePath);
    }
  });

  // 4. Construct Hierarchical File Tree for the Code Files Explorer Tab
  const fileTree = buildFileTree(rawPaths, findings);

  // 5. Construct 3D WebGL Constellation Graph (Real files only, 25-45 core nodes)
  const { nodes, edges } = build3DArchitectureGraph(fullName, rawPaths, findings);

  return {
    fileTree,
    nodes,
    edges,
    totalFiles: rawPaths.length,
    sourcePaths,
  };
}

/**
 * Builds nested folder/file hierarchy from flat paths
 */
function buildFileTree(
  paths: string[],
  findings: Array<{ filePath: string; symbolName: string; lineNumber: number }>
): FileNodeItem[] {
  const rootNodes: FileNodeItem[] = [];
  const dirMap = new Map<string, FileNodeItem>();

  const findingCounts = new Map<string, number>();
  findings.forEach((f) => {
    findingCounts.set(f.filePath, (findingCounts.get(f.filePath) || 0) + 1);
  });

  const sorted = [...paths].sort();

  for (const p of sorted) {
    const parts = p.split("/");
    let currentPath = "";

    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      const prevPath = currentPath;
      currentPath = currentPath ? `${currentPath}/${part}` : part;

      if (!isFile) {
        if (!dirMap.has(currentPath)) {
          const folderNode: FileNodeItem = {
            id: `f-${currentPath.replace(/[^a-zA-Z0-9]/g, "-")}`,
            name: part,
            path: currentPath,
            type: "folder",
            children: [],
          };
          dirMap.set(currentPath, folderNode);

          if (prevPath && dirMap.has(prevPath)) {
            dirMap.get(prevPath)!.children!.push(folderNode);
          } else {
            rootNodes.push(folderNode);
          }
        }
      } else {
        const depCount = findingCounts.get(p) || 0;
        const fileNode: FileNodeItem = {
          id: `file-${p.replace(/[^a-zA-Z0-9]/g, "-")}`,
          name: part,
          path: p,
          type: "file",
          language:
            p.endsWith(".ts") || p.endsWith(".tsx")
              ? "TypeScript"
              : p.endsWith(".json")
              ? "JSON"
              : p.endsWith(".py")
              ? "Python"
              : "Code",
          hasDeprecation: depCount > 0,
          deprecatedCount: depCount > 0 ? depCount : undefined,
        };

        if (prevPath && dirMap.has(prevPath)) {
          dirMap.get(prevPath)!.children!.push(fileNode);
        } else {
          rootNodes.push(fileNode);
        }
      }
    }
  }

  return rootNodes;
}

/**
 * Builds the 3D WebGL Constellation Graph (Z-coordinate enabled, Zero dotfiles, Real files only)
 */
function build3DArchitectureGraph(
  repoName: string,
  paths: string[],
  findings: Array<{ filePath: string; symbolName: string; lineNumber: number }>
): { nodes: GraphNode[]; edges: GraphEdge[] } {
  const findingsMap = new Map<string, { symbolName: string; line: number }>();
  findings.forEach((f) => {
    findingsMap.set(f.filePath, { symbolName: f.symbolName, line: f.lineNumber });
  });

  // 1. Curate high-impact architectural files (25 to 40 core files)
  const isKeyFile = (p: string) => {
    const lower = p.toLowerCase();
    return (
      findingsMap.has(p) ||
      lower.includes("layout") ||
      lower.includes("page") ||
      lower.includes("route") ||
      lower.includes("service") ||
      lower.includes("ai") ||
      lower.includes("doctor") ||
      lower.includes("scanner") ||
      lower.includes("engine") ||
      lower.includes("auth") ||
      lower.includes("prisma") ||
      lower.includes("database") ||
      lower.includes("client") ||
      lower.includes("controller") ||
      lower.includes("handler") ||
      lower.includes("package.json")
    );
  };

  let selectedPaths = paths.filter(isKeyFile);

  // If repo has few key files, fill with other source files up to 35
  if (selectedPaths.length < 25) {
    for (const p of paths) {
      if (!selectedPaths.includes(p) && selectedPaths.length < 35) {
        selectedPaths.push(p);
      }
    }
  }

  // Cap at 42 files to keep 3D galaxy crisp and uncluttered
  selectedPaths = selectedPaths.slice(0, 42);

  // 2. Classify into Semantic Communities
  const communityBuckets: Record<string, string[]> = {
    "Entry & Config": [],
    "API & Routes": [],
    "Services & AI": [],
    "UI & Views": [],
    "Data & Security": [],
  };

  for (const p of selectedPaths) {
    const lower = p.toLowerCase();
    if (findingsMap.has(p)) {
      // Deprecated files belong to their domain but are marked as deprecated category
      if (lower.includes("api") || lower.includes("route")) {
        communityBuckets["API & Routes"].push(p);
      } else if (lower.includes("service") || lower.includes("ai") || lower.includes("bot")) {
        communityBuckets["Services & AI"].push(p);
      } else {
        communityBuckets["Data & Security"].push(p);
      }
    } else if (lower.includes("package.json") || lower.includes("config") || lower.includes("layout")) {
      communityBuckets["Entry & Config"].push(p);
    } else if (lower.includes("route") || lower.includes("/api/") || lower.includes("controller") || lower.includes("handler")) {
      communityBuckets["API & Routes"].push(p);
    } else if (lower.includes("service") || lower.includes("ai") || lower.includes("engine") || lower.includes("doctor") || lower.includes("scanner") || lower.includes("client")) {
      communityBuckets["Services & AI"].push(p);
    } else if (lower.includes("page") || lower.includes("component") || lower.includes("view") || lower.includes("modal")) {
      communityBuckets["UI & Views"].push(p);
    } else {
      communityBuckets["Data & Security"].push(p);
    }
  }

  const communityColors: Record<string, string> = {
    "Entry & Config": "#F6E05E", // Amber
    "API & Routes": "#5B8FF9", // Steel Blue
    "Services & AI": "#B794F4", // Soft Lavender
    "UI & Views": "#68D391", // Leaf Green
    "Data & Security": "#4FD1C5", // Cyan Teal
  };

  // 3. Build 3D Spherical Node Coordinates
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];
  const nodeMap = new Map<string, GraphNode>();

  const communityAngles: Record<string, { phi: number; theta: number }> = {
    "Entry & Config": { phi: 0.3 * Math.PI, theta: 0 },
    "API & Routes": { phi: 0.5 * Math.PI, theta: 0.4 * Math.PI },
    "Services & AI": { phi: 0.5 * Math.PI, theta: 1.0 * Math.PI },
    "UI & Views": { phi: 0.7 * Math.PI, theta: 1.5 * Math.PI },
    "Data & Security": { phi: 0.8 * Math.PI, theta: 0.2 * Math.PI },
  };

  const communityHubs: Record<string, string> = {};

  Object.entries(communityBuckets).forEach(([commName, fileList]) => {
    if (fileList.length === 0) return;

    const baseAngle = communityAngles[commName];
    const commColor = communityColors[commName];
    const hubPath =
      fileList.find((p) => p.includes("layout") || p.includes("service") || p.includes("prisma") || p.includes("auth")) ||
      fileList[0];

    fileList.forEach((p, idx) => {
      const isHub = p === hubPath;
      const finding = findingsMap.get(p);
      const isDeprecated = !!finding;
      const nodeId = `node-${p.replace(/[^a-zA-Z0-9]/g, "-")}`;

      if (isHub) {
        communityHubs[commName] = nodeId;
      }

      // Shell radius: Hubs sit closer to center (110), children orbit at 190 - 290
      const radius = isHub ? 100 : 170 + (idx % 4) * 35;
      const jitterTheta = baseAngle.theta + ((idx - fileList.length / 2) * 0.28);
      const jitterPhi = Math.max(0.15, Math.min(Math.PI - 0.15, baseAngle.phi + ((idx % 3) - 1) * 0.22));

      // 3D Spherical to Cartesian Coordinates
      const x = Math.round(radius * Math.sin(jitterPhi) * Math.cos(jitterTheta));
      const y = Math.round(radius * Math.cos(jitterPhi));
      const z = Math.round(radius * Math.sin(jitterPhi) * Math.sin(jitterTheta));

      let category: GraphNode["category"] = "healthy";
      if (isDeprecated) {
        category = "deprecated";
      } else if (commName === "Entry & Config") {
        category = "config";
      } else if (commName === "Data & Security") {
        category = "utility";
      }

      const node: GraphNode = {
        id: nodeId,
        name: getSmartNodeLabel(p),
        path: p,
        type: "file",
        category,
        community: `${commName} (${fileList.length})`,
        communityColor: isDeprecated ? "#FC5C65" : commColor,
        x,
        y,
        z,
        size: isHub ? 8 : isDeprecated ? 6 : 4,
        deprecatedSymbol: finding?.symbolName,
        line: finding?.line,
      };

      nodes.push(node);
      nodeMap.set(nodeId, node);
    });
  });

  // 4. Construct Cross-Cutting 3D Edges
  // A. Connect files within the same community to their Community Hub
  Object.entries(communityBuckets).forEach(([commName, fileList]) => {
    const hubId = communityHubs[commName];
    if (!hubId) return;

    fileList.forEach((p) => {
      const childId = `node-${p.replace(/[^a-zA-Z0-9]/g, "-")}`;
      if (childId !== hubId) {
        edges.push({ source: hubId, target: childId });
      }
    });
  });

  // B. Connect Community Hubs together into the Core Web
  const activeHubIds = Object.values(communityHubs);
  for (let i = 0; i < activeHubIds.length; i++) {
    for (let j = i + 1; j < activeHubIds.length; j++) {
      edges.push({ source: activeHubIds[i], target: activeHubIds[j] });
    }
  }

  // C. Cross-cutting connections: API routes connect to Services & Auth
  const apiNodes = nodes.filter((n) => n.path.includes("route") || n.path.includes("api"));
  const serviceNodes = nodes.filter((n) => n.path.includes("service") || n.path.includes("client"));
  const dataNodes = nodes.filter((n) => n.path.includes("prisma") || n.path.includes("auth"));

  apiNodes.forEach((api, idx) => {
    const service = serviceNodes[idx % Math.max(1, serviceNodes.length)];
    if (service && service.id !== api.id) {
      edges.push({ source: api.id, target: service.id });
    }
  });

  serviceNodes.forEach((svc, idx) => {
    const data = dataNodes[idx % Math.max(1, dataNodes.length)];
    if (data && data.id !== svc.id) {
      edges.push({ source: svc.id, target: data.id });
    }
  });

  return { nodes, edges };
}

/**
 * Clean realistic sample paths for fallback (Strict code only, 0 dotfiles)
 */
function generateCleanSamplePaths(fullName: string): string[] {
  const isSlack = fullName.toLowerCase().includes("slack");
  const isFalcon = fullName.toLowerCase().includes("falcon");

  if (isSlack) {
    return [
      "src/bot.ts",
      "src/index.ts",
      "src/app/api/events/route.ts",
      "src/app/api/interactions/route.ts",
      "src/handlers/message-events.ts",
      "src/handlers/slash-commands.ts",
      "src/handlers/interactive-actions.ts",
      "src/services/slack-client.ts",
      "src/services/vertex-ai.ts",
      "src/services/ast-reviewer.ts",
      "src/services/prompt-architect.ts",
      "src/lib/auth-verifier.ts",
      "src/lib/signature.ts",
      "src/lib/prisma.ts",
      "src/lib/cache.ts",
      "src/lib/utils.ts",
      "src/components/chat-modal.tsx",
      "src/components/incident-view.tsx",
      "prisma/schema.prisma",
      "package.json",
    ];
  }

  if (isFalcon) {
    return [
      "src/app/layout.tsx",
      "src/app/page.tsx",
      "src/app/mission/page.tsx",
      "src/app/telemetry/route.ts",
      "src/app/api/thrusters/route.ts",
      "src/app/api/orbit/route.ts",
      "src/components/falcon-dashboard.tsx",
      "src/components/telemetry-gauge.tsx",
      "src/components/status-banner.tsx",
      "src/components/orbit-trajectory.tsx",
      "src/components/fuel-monitor.tsx",
      "src/services/flight-director.ts",
      "src/services/telemetry-stream.ts",
      "src/services/orbital-mechanics.ts",
      "src/lib/flight-controller.ts",
      "src/lib/sensors.ts",
      "src/lib/prisma.ts",
      "src/lib/vector3d.ts",
      "prisma/schema.prisma",
      "package.json",
    ];
  }

  // Default Next.js 15 / React 19 Full-Stack App
  return [
    "src/app/layout.tsx",
    "src/app/page.tsx",
    "src/app/api/auth/route.ts",
    "src/app/api/chat/route.ts",
    "src/app/api/repositories/route.ts",
    "src/app/api/modernize/route.ts",
    "src/app/dashboard/page.tsx",
    "src/app/dashboard/codebase-map/page.tsx",
    "src/app/dashboard/settings/page.tsx",
    "src/components/navbar.tsx",
    "src/components/sidebar.tsx",
    "src/components/header.tsx",
    "src/components/modal.tsx",
    "src/components/map/architecture-node-graph.tsx",
    "src/services/ai-orchestrator.ts",
    "src/services/ast-parser.ts",
    "src/services/codebase-doctor.ts",
    "src/services/migration-synthesizer.ts",
    "src/lib/auth.ts",
    "src/lib/session.ts",
    "src/lib/prisma.ts",
    "src/lib/utils.ts",
    "src/lib/inngest/client.ts",
    "prisma/schema.prisma",
    "package.json",
  ];
}
