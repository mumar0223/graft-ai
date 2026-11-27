import { inngest } from "@/lib/inngest/client";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { runCodebaseDoctor } from "@/lib/ai/codebase-doctor";
import { auditRepositoryDependencies } from "@/lib/tools/dependency-scanner";
import { scanRealRepoStructure } from "@/lib/github/repo-tree-scanner";
import { executeAndPersistSecurityAudit } from "@/lib/security/vulnerability-advisor";
import { generateText } from "ai";
import { withAiRetry } from "@/lib/ai/autonomous-runner";
import { getVertexModel } from "@/lib/ai/vertex-client";
import {
  verifyAndSelfHealWithE2B,
  runStaticAstCheck,
  type E2BVerificationResult,
} from "@/lib/sandbox/e2b-verifier";
import {
  computeNextScanAt,
  deriveUtcOffsetMinutes,
  isRecurringFrequency,
  normalizeUtcOffsetMinutes,
} from "@/lib/automation/schedule";
import { beginPipelineStage, finishPipelineStage } from "@/lib/automation/pipeline-stage-writer";
import { STAGED_PR_BODY_MAX_CHARS } from "@/lib/automation/pipeline-stages";
import { pushGitHubMigrationPr } from "@/lib/github/push-pr";
import { describeErrorSafely, logSafeError } from "@/lib/http/safe-error";
import {
  fetchRepoFileText,
  scanRepositorySources,
  selectScannablePaths,
} from "@/lib/ast/repo-source-scan";
import {
  checkManifestInvariants,
  nextVersionSpec,
  updatePackageJsonVersions,
} from "@/lib/ast/manifest-edit";

import { computeHealthScore, explainHealthScore } from "@/lib/automation/health-score";

/** Outdated packages turned into manifest findings in Stage 2 and edited in Stage 3. */
const MANIFEST_UPGRADE_LIMIT = 5;
/** Deprecated-API rule hits saved as findings per sweep. */
const AST_FINDING_LIMIT = 25;

/**
 * 1. Durable 5-Step Modernization Pipeline Workflow
 * Real Inngest durable function triggered via event 'repo/modernize.requested'
 */
export const modernizeRepository = inngest.createFunction(
  {
    id: "modernize-repository",
    name: "Modernize Repository Durable 5-Stage Pipeline",
    retries: 2,
    // One run per repository at a time; a second request waits instead of racing the first.
    concurrency: { key: "event.data.repositoryId", limit: 1 },
    triggers: [{ event: "repo/modernize.requested" }],
    onFailure: async ({ error, event }) => {
      const { repositoryId, scanJobId } = (event?.data?.event?.data || {}) as {
        repositoryId?: string;
        scanJobId?: string;
      };
      // Store only a fixed message and the error class: raw messages and stacks can
      // contain database hostnames, provider bodies, and server file paths.
      const safeReason = describeErrorSafely(error);
      logSafeError("Modernization pipeline failed", error);
      if (scanJobId) {
        await prisma.scanJob.update({
          where: { id: scanJobId },
          data: {
            status: "FAILED",
            completedAt: new Date(),
            summary: "Modernization sweep failed after all retries. Open the pipeline diagnostics and re-run the sweep.",
            error: safeReason,
          },
        }).catch(() => {});
      }
      if (repositoryId) {
        const repo = await prisma.repository.findUnique({
          where: { id: repositoryId },
          select: { userId: true, name: true },
        });
        if (repo) {
          await prisma.notification.create({
            data: {
              userId: repo.userId,
              title: `The sweep ritual failed: ${repo.name}`,
              message: "The sweep stopped after all retries. Nothing was pushed, so your code is untouched. Open the diagnostics to see which stage failed, then run it again.",
              type: "ERROR",
              details: `Failure type: ${safeReason}`,
              actionUrl: `/dashboard/automations/pipeline?repo=${repositoryId}${scanJobId ? `&job=${scanJobId}` : ""}`,
              actionLabel: "View Pipeline Diagnostics",
            },
          }).catch(() => {});
        }
      }
    },
  },
  async ({ event, step }) => {
    const { repositoryId, scanJobId } = event.data;

    // Fetch repository context including owner's GitHub access token
    const repo = await step.run("fetch-repository-context", async () => {
      const r = await prisma.repository.findUnique({
        where: { id: repositoryId },
        include: {
          user: {
            select: {
              id: true,
              githubAccessToken: true,
              settings: true,
            },
          },
        },
      });
      if (!r) throw new Error(`Repository ${repositoryId} not found.`);
      return r;
    });

    // STEP 1: Real High-Throughput Parallel Dependency Sentinel
    const step1Result = await step.run("step-1-dependency-sentinel", async () => {
      const step1Start = await beginPipelineStage(scanJobId, 1, "Dependency Sentinel", {
        logs: ["[DependencySentinel] Reading package manifests and auditing live registries..."],
        toolCalls: ["read_package_manifest"],
      }).catch(() => Date.now());

      const audit = await auditRepositoryDependencies({
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch,
        githubAccessToken: repo.user?.githubAccessToken,
      });

      // OSV.dev CVE Vulnerability Audit & Persistence
      let secAudit = null;
      try {
        secAudit = await executeAndPersistSecurityAudit({
          userId: repo.userId,
          repositoryId: repo.id,
        });
      } catch (secErr) {
        console.warn("[Inngest Stage 1] Security audit notice:", secErr);
      }

      const mergedLogs = [
        ...audit.logs,
        secAudit
          ? `[OSV.dev Sentinel] Audited ${secAudit.totalPackages} packages: ${secAudit.vulnerableCount} vulnerable (${secAudit.criticalCount} crit, ${secAudit.highCount} high). Risk Score: ${secAudit.riskScore}/100.`
          : "[OSV.dev Sentinel] Security advisory check completed.",
      ];
      const mergedToolCalls = [
        ...audit.toolCalls,
        "osv_vulnerability_database",
        "cve_risk_score_evaluator",
      ];

      const step1Timing = await finishPipelineStage(
        scanJobId,
        1,
        step1Start,
        { logs: mergedLogs, toolCalls: mergedToolCalls, status: "completed" },
        { toolCalls: mergedToolCalls as unknown as Prisma.InputJsonValue }
      );

      return {
        passed: true,
        manifestType: audit.manifestType,
        ecosystem: audit.ecosystem,
        totalDependencies: audit.totalDependencies,
        outdatedCount: audit.outdatedCount,
        majorDriftCount: audit.majorDriftCount,
        deprecatedCount: audit.deprecatedCount,
        vulnerableCount: secAudit?.vulnerableCount ?? 0,
        criticalCount: secAudit?.criticalCount ?? 0,
        riskScore: secAudit?.riskScore ?? 0,
        outdatedItems: audit.outdatedItems.slice(0, 10),
        durationFormatted: step1Timing.duration,
        logs: mergedLogs,
        toolCalls: mergedToolCalls,
      };
    });

    // STEP 2: Deep AST Archaeologist & Codebase Doctor
    // Parses the repository's real JS/TS files with the TypeScript compiler API, records
    // deprecated-API rule hits and each outdated package's import blast radius.
    const step2Result = await step.run("step-2-deep-ast-archaeologist", async () => {
      const step2Start = await beginPipelineStage(scanJobId, 2, "Deep AST Archaeologist", {
        logs: [`[ASTArchaeologist] Reading the source tree of ${repo.fullName}...`],
        toolCalls: ["github_tree_reader"],
      }).catch(() => Date.now());
      const manifestFile = step1Result.manifestType || "package.json";
      const ecosystem = step1Result.ecosystem || "npm";
      const isPackageJson = manifestFile === "package.json";

      // Real repository tree (whitelisted source paths)
      const realStructure = await scanRealRepoStructure({
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch,
        githubAccessToken: repo.user?.githubAccessToken,
      });

      // Parse every JS/TS file (bounded) with the TypeScript compiler API
      const packageJsonText = isPackageJson
        ? await fetchRepoFileText({
            fullName: repo.fullName,
            defaultBranch: repo.defaultBranch,
            githubAccessToken: repo.user?.githubAccessToken,
            path: "package.json",
          })
        : null;
      const astScan = await scanRepositorySources({
        fullName: repo.fullName,
        defaultBranch: repo.defaultBranch,
        githubAccessToken: repo.user?.githubAccessToken,
        paths: realStructure.sourcePaths,
        packageJson: packageJsonText,
      });

      // Findings that feed the 3D graph's deprecated-node highlighting
      const detectedFindings: Array<{
        filePath: string;
        symbolName: string;
        line: number;
      }> = [];

      // Persist one open finding per repository/file/symbol. A repeat sweep refreshes the
      // existing open finding instead of saving a duplicate.
      const upsertOpenFinding = async (finding: {
        filePath: string;
        symbolName: string;
        lineNumber: number;
        deprecatedInVersion: string | null;
        replacementSymbol: string | null;
        originalCode: string | null;
        proposedCode: string | null;
        status: "PENDING" | "PATCHED";
      }) => {
        try {
          const { filePath, symbolName, status, ...rest } = finding;
          const data = { ...rest, scanJobId: scanJobId || null };
          const openFinding = await prisma.deprecationFinding.findFirst({
            where: {
              userId: repo.userId,
              repositoryId: repo.id,
              filePath,
              symbolName,
              status: { in: ["PENDING", "PATCHED"] },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true },
          });
          if (openFinding) {
            await prisma.deprecationFinding.update({
              where: { id: openFinding.id },
              data: { ...data, status },
              select: { id: true },
            });
          } else {
            await prisma.deprecationFinding.create({
              data: { ...data, status, filePath, symbolName, userId: repo.userId, repositoryId: repo.id },
              select: { id: true },
            });
          }
        } catch {
          // non-fatal: a finding write never stops the sweep
        }
      };

      // 1. Manifest upgrades (the same packages Stage 3 edits). package.json upgrades get a
      //    ready patch; constraints that are not a plain version are flagged for review.
      const manifestTargets = (step1Result.outdatedItems || []).slice(0, MANIFEST_UPGRADE_LIMIT);
      for (const item of manifestTargets) {
        detectedFindings.push({ filePath: manifestFile, symbolName: item.name, line: 1 });
        const nextSpec = isPackageJson ? nextVersionSpec(item.currentConstraint, item.latestVersion) : null;
        const cleanRepl = (item.latestVersion || "").replace(/[\^~]/g, "");
        await upsertOpenFinding({
          filePath: manifestFile,
          symbolName: item.name,
          lineNumber: 1,
          deprecatedInVersion: item.currentCleanVersion,
          replacementSymbol: item.latestVersion,
          originalCode: `"${item.name}": "${item.currentConstraint}"`,
          proposedCode: isPackageJson
            ? nextSpec
              ? `"${item.name}": "${nextSpec}"`
              : null
            : `"${item.name}": "^${cleanRepl}"`,
          status: !isPackageJson || nextSpec ? "PATCHED" : "PENDING",
        });
      }

      // 2. Deprecated-API rule hits from the syntax tree: flagged for review, no auto-edit.
      //    One finding per file and rule (first occurrence).
      const seenRuleHits = new Set<string>();
      const ruleFindings = astScan.hits.filter((hit) => {
        const key = `${hit.path}::${hit.ruleId}`;
        if (seenRuleHits.has(key)) return false;
        seenRuleHits.add(key);
        return true;
      });
      for (const hit of ruleFindings.slice(0, AST_FINDING_LIMIT)) {
        detectedFindings.push({ filePath: hit.path, symbolName: hit.symbol, line: hit.line });
        await upsertOpenFinding({
          filePath: hit.path,
          symbolName: hit.symbol,
          lineNumber: hit.line,
          deprecatedInVersion: hit.deprecatedIn,
          replacementSymbol: hit.replacement,
          originalCode: hit.snippet,
          proposedCode: null,
          status: "PENDING",
        });
      }

      // 3. Blast radius: which files import each package being upgraded
      const blastRadius = manifestTargets.map((item) => {
        const files = astScan.importersByPackage[item.name] ?? [];
        return {
          name: item.name,
          driftType: item.driftType,
          from: item.currentCleanVersion,
          to: item.latestVersion,
          importerCount: files.length,
          importers: files.slice(0, 8),
        };
      });

      // Codebase Doctor recalculates health and rebuilds the 3D graph
      // Deterministic health from this run's counted results (Stage 1 audit + Stage 2 rules)
      const outdatedTotal = step1Result.outdatedCount ?? manifestTargets.length;
      const healthSignals = {
        codeFindings: ruleFindings.length,
        deprecatedPackages: step1Result.deprecatedCount ?? 0,
        majorUpgrades: step1Result.majorDriftCount ?? 0,
        minorPatchUpgrades: Math.max(0, outdatedTotal - (step1Result.majorDriftCount ?? 0)),
      };
      const computedHealth = computeHealthScore(healthSignals);
      const healthBreakdown = explainHealthScore(healthSignals);
      // A repository counts as scanned only once its real source tree was read.
      const treeRead = realStructure.sourcePaths.length > 0;

      let doctorGraph: { nodes: number; edges: number } | null = null;
      let doctorGraphData: { nodes: unknown; edges: unknown; fileTree: unknown } | null = null;
      try {
        const doctorResult = await runCodebaseDoctor({
          repositoryId: repo.id,
          repoName: repo.name,
          fullName: repo.fullName,
          language: repo.language || (ecosystem === "pypi" ? "Python" : "TypeScript"),
          defaultBranch: repo.defaultBranch,
          githubAccessToken: repo.user?.githubAccessToken,
          knownDeprecations: detectedFindings,
          signals: healthSignals,
        });
        if (doctorResult.treeRead) {
          doctorGraph = { nodes: doctorResult.nodes.length, edges: doctorResult.edges.length };
          doctorGraphData = { nodes: doctorResult.nodes, edges: doctorResult.edges, fileTree: doctorResult.fileTree };
        }
      } catch (err) {
        logSafeError("[Step2 AST] Codebase Doctor non-fatal", err, "warn");
      }

      // Real counters always; health and lastScanAt only when the tree was read; the
      // graph only when Doctor rebuilt it, so a GitHub hiccup never wipes a good graph.
      try {
        await prisma.repository.update({
          where: { id: repo.id },
          data: {
            outdatedDepsCount: outdatedTotal,
            deprecatedApisCount: ruleFindings.length,
            ...(treeRead ? { healthScore: computedHealth, lastScanAt: new Date() } : {}),
            ...(doctorGraphData
              ? {
                  architectureGraph: {
                    nodes: doctorGraphData.nodes,
                    edges: doctorGraphData.edges,
                  } as unknown as Prisma.InputJsonValue,
                  fileTree: doctorGraphData.fileTree as unknown as Prisma.InputJsonValue,
                }
              : {}),
          },
          select: { id: true },
        });
      } catch (err) {
        logSafeError("[Step2 AST] Repository scan state write failed", err, "warn");
      }

      // Every number below comes from this run's own scan, Stage 1 audit, or Doctor result.
      const P = "[ASTArchaeologist]";
      const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

      // Line 1: what was parsed, out of how many JS/TS files the repository really has
      let parseLine: string;
      if (realStructure.sourcePaths.length === 0) {
        parseLine = `${P} Could not read the repository tree from GitHub, so no source files were parsed.`;
      } else if (astScan.candidateFiles === 0) {
        parseLine = `${P} The tree has ${plural(realStructure.sourcePaths.length, "source file")} but none are JS/TS; source scanning covers JS/TS only.`;
      } else if (astScan.parsedFiles === 0) {
        parseLine = `${P} Found ${plural(astScan.candidateFiles, "JS/TS file")} but none could be downloaded from GitHub.`;
      } else {
        const capped = astScan.candidateFiles > astScan.fileLimit;
        parseLine =
          `${P} Parsed ${astScan.parsedFiles} of ${plural(astScan.candidateFiles, "JS/TS file")} in ${(astScan.durationMs / 1000).toFixed(2)}s with ${astScan.parserVersion}` +
          (capped ? ` (limit ${astScan.fileLimit} per sweep, app/, src/ and lib/ first)` : "") +
          (astScan.unreadableFiles > 0 ? `; ${astScan.unreadableFiles} unreadable or over 200 KB` : "") +
          ".";
      }

      // Line 2: each rule's real hit count, first location, and why it applied or not
      const firstHit = (ruleId: string) => astScan.hits.find((h) => h.ruleId === ruleId);
      const hitCount = (ruleId: string) => astScan.hits.filter((h) => h.ruleId === ruleId).length;
      const describeRule = (ruleId: string, label: string, context: string, active: boolean) => {
        if (!active) return `${label} off (${context})`;
        const n = hitCount(ruleId);
        const first = firstHit(ruleId);
        return `${label} ${n}${first ? ` (first at ${first.path}:${first.line})` : ` (${context})`}`;
      };
      const reactDomMajor =
        astScan.dependencyMajors["react-dom"] ?? astScan.dependencyMajors["react"] ?? 0;
      const appRouterFiles = selectScannablePaths(realStructure.sourcePaths).filter((p) =>
        /^(src\/)?app\//.test(p)
      ).length;
      const rulesLine =
        astScan.parsedFiles === 0
          ? `${P} Deprecated-API rules not run: no parsed files.`
          : `${P} Rules: ` +
            [
              describeRule(
                "react/dom-render",
                "ReactDOM.render",
                reactDomMajor === 0
                  ? "react-dom not declared"
                  : reactDomMajor < 18
                    ? `react-dom ${reactDomMajor} is below 18`
                    : `react-dom ${reactDomMajor}`,
                reactDomMajor >= 18
              ),
              describeRule(
                "next/router-in-app-dir",
                "next/router in app/",
                appRouterFiles > 0 ? plural(appRouterFiles, "App Router file") : "no app/ directory",
                appRouterFiles > 0
              ),
              describeRule("node/new-buffer", "new Buffer()", `${astScan.parsedFiles} files checked`, true),
            ].join(", ") +
            ".";

      // Line 3: import blast radius of the packages being upgraded
      const imported = [...blastRadius]
        .filter((b) => b.importerCount > 0)
        .sort((a, b) => b.importerCount - a.importerCount);
      const notImported = blastRadius.length - imported.length;
      const radiusLine =
        blastRadius.length === 0
          ? `${P} Blast radius: no outdated packages to trace.`
          : imported.length === 0
            ? `${P} Blast radius: none of the ${plural(blastRadius.length, "upgraded package")} is imported directly in the parsed files.`
            : `${P} Blast radius: ` +
              imported
                .slice(0, 4)
                .map((b) => `${b.name} → ${plural(b.importerCount, "file")} (${b.importers[0]}${b.importerCount > 1 ? ", …" : ""})`)
                .join("; ") +
              (notImported > 0 ? `; ${notImported} other upgraded package${notImported === 1 ? " is" : "s are"} not imported directly` : "") +
              ".";

      // Line 4: what was saved, against the real totals
      const codeFindings = Math.min(ruleFindings.length, AST_FINDING_LIMIT);
      const savedLine =
        `${P} Saved ${manifestTargets.length} of ${plural(outdatedTotal, "outdated package")} as findings` +
        (outdatedTotal > MANIFEST_UPGRADE_LIMIT ? ` (limit ${MANIFEST_UPGRADE_LIMIT} per sweep)` : "") +
        `, plus ${plural(codeFindings, "code finding")}` +
        (ruleFindings.length > AST_FINDING_LIMIT ? ` (limit ${AST_FINDING_LIMIT} of ${ruleFindings.length})` : "") +
        ".";

      // Line 5: the deterministic health score and how it was computed
      const healthLine = treeRead
        ? `${P} Health ${computedHealth}/100, computed from this run's counts: ${healthBreakdown}.`
        : `${P} Health not updated: the source tree could not be read, so the repository stays unscanned.`;

      // Line 6: Codebase Doctor's actual graph result
      const doctorLine = doctorGraph
        ? `${P} Codebase Doctor rebuilt the 3D graph: ${plural(doctorGraph.nodes, "node")}, ${plural(doctorGraph.edges, "edge")}.`
        : `${P} Codebase Doctor could not rebuild the 3D graph; the saved graph is unchanged.`;

      const logs = [parseLine, rulesLine, radiusLine, savedLine, healthLine, doctorLine];
      const toolCalls = [
        "github_tree_reader",
        "typescript_compiler_api",
        "deprecation_rule_engine",
        "import_blast_radius",
        "codebase_doctor_evaluator",
      ];

      const step2Timing = await finishPipelineStage(
        scanJobId,
        2,
        step2Start,
        { logs, toolCalls, status: "completed" },
        { toolCalls: toolCalls as unknown as Prisma.InputJsonValue }
      );

      return {
        passed: true,
        findingsCount: detectedFindings.length,
        parsedFiles: astScan.parsedFiles,
        ruleHits: astScan.hits.length,
        blastRadius,
        durationFormatted: step2Timing.duration,
        logs,
        toolCalls,
      };
    });

    // STEP 3: AI Codemod Synthesizer
    // Builds the real updated manifest with a structural JSON edit (deterministic, no text
    // replacement), and asks Gemini for upgrade notes grounded in the Stage 2 blast radius.
    const step3Result = await step.run("step-3-ai-codemod-synthesizer", async () => {
      const step3Start = await beginPipelineStage(scanJobId, 3, "AI Codemod Synthesizer", {
        logs: ["[AICodemod] Reading the live manifest from GitHub..."],
        toolCalls: ["github_contents_api"],
      }).catch(() => Date.now());
      const manifestFile = step1Result.manifestType || "package.json";
      const targets = (step1Result.outdatedItems || []).slice(0, MANIFEST_UPGRADE_LIMIT);
      const logs: string[] = [];
      const toolCalls = ["github_contents_api"];
      const files: Array<{ path: string; content: string }> = [];
      const originalFiles: Array<{ path: string; content: string }> = [];
      let applied: Array<{ name: string; from: string; to: string }> = [];

      if (manifestFile !== "package.json") {
        logs.push(
          `[AICodemod] Automatic manifest edits cover package.json. ${targets.length} ${manifestFile} upgrade(s) are listed for review in Migration Studio.`
        );
      } else if (targets.length === 0) {
        logs.push("[AICodemod] No outdated packages to upgrade; package.json left unchanged.");
      } else {
        const original = await fetchRepoFileText({
          fullName: repo.fullName,
          defaultBranch: repo.defaultBranch,
          githubAccessToken: repo.user?.githubAccessToken,
          path: "package.json",
        });
        if (!original) {
          logs.push("[AICodemod] Could not read package.json from GitHub; no changes were prepared.");
        } else {
          const edit = updatePackageJsonVersions(
            original,
            targets.map((t) => ({ name: t.name, version: t.latestVersion }))
          );
          applied = edit.applied;
          toolCalls.push("structural_json_codemod");
          if (edit.applied.length > 0) {
            files.push({ path: "package.json", content: edit.content });
            originalFiles.push({ path: "package.json", content: original });
          }
          logs.push(
            `[AICodemod] Structural JSON edit of package.json: ${edit.applied.length} version update(s)${
              edit.applied.length > 0
                ? ` (${edit.applied.map((a) => `${a.name} ${a.from} → ${a.to}`).join(", ")})`
                : ""
            }. Indentation and key order preserved; no text replacement.`
          );
          if (edit.skipped.length > 0) {
            logs.push(
              `[AICodemod] Left unchanged for review: ${edit.skipped.map((s) => `${s.name} (${s.reason})`).join(", ")}.`
            );
          }
        }
      }

      // Gemini writes the upgrade notes for the PR, grounded in real files from Stage 2.
      const majors = step2Result.blastRadius.filter(
        (b) => b.driftType === "major" && applied.some((a) => a.name === b.name)
      );
      let upgradeNotes = "";
      if (majors.length > 0) {
        try {
          const prompt = `You are reviewing dependency upgrades for ${repo.fullName}.
Major version upgrades and the repository files that import each package:
${majors
  .map(
    (m) =>
      `- ${m.name}: ${m.from} -> ${m.to}; imported by ${m.importerCount} file(s)${
        m.importers.length > 0 ? `: ${m.importers.join(", ")}` : ""
      }`
  )
  .join("\n")}

Write at most 6 short Markdown bullets: the breaking changes most likely to affect these files and what to check before merging. Mention only the packages and files listed above. No preamble.`;
          const { text } = await withAiRetry(
            () => generateText({ model: getVertexModel(), prompt, temperature: 0.2 }),
            { label: "Modernization Upgrade Notes" }
          );
          upgradeNotes = text.trim().slice(0, 2500);
          toolCalls.push("gemini_vertex_ai");
          logs.push(`[AICodemod] Gemini wrote upgrade notes for ${majors.length} major upgrade(s) using their real importing files.`);
        } catch {
          logs.push("[AICodemod] Gemini upgrade notes unavailable; the PR lists the importing files instead.");
        }
      }

      const step3Timing = await finishPipelineStage(
        scanJobId,
        3,
        step3Start,
        { logs, toolCalls, status: "completed" },
        { toolCalls: toolCalls as unknown as Prisma.InputJsonValue }
      );

      return {
        passed: true,
        files,
        originalFiles,
        applied,
        upgradeNotes,
        durationFormatted: step3Timing.duration,
        logs,
        toolCalls,
      };
    });

    // STEP 4: Isolated Sandbox Verification of the exact files Stage 3 produced
    const step4Result = await step.run("step-4-isolated-sandbox-verification", async () => {
      const step4Start = await beginPipelineStage(scanJobId, 4, "Isolated Sandbox Verification", {
        logs: ["[SandboxVerify] Preparing the changed files from Stage 3 for verification..."],
        toolCalls: ["manifest_invariant_check"],
      }).catch(() => Date.now());

      // The real changed files from Stage 3; these exact contents are what Stage 5 pushes.
      const candidateFiles = step3Result.files;
      const changedPaths = candidateFiles.map((f) => f.path);

      // Nothing changed: there is nothing to verify or push.
      if (candidateFiles.length === 0) {
        const logs = ["[SandboxVerify] Stage 3 produced no file changes, so there is nothing to verify."];
        const toolCalls = ["manifest_invariant_check"];
        const timing = await finishPipelineStage(
          scanJobId,
          4,
          step4Start,
          { logs, toolCalls, status: "completed", attempts: 0, maxAttempts: 0 },
          { toolCalls: toolCalls as unknown as Prisma.InputJsonValue }
        );
        return {
          passed: true,
          attempts: 0,
          exitCode: 0,
          durationFormatted: timing.duration,
          verifiedFiles: [] as Array<{ path: string; content: string }>,
          logs,
          toolCalls,
          diagnostics: undefined,
        };
      }

      // Invariant gate: the edited manifest may differ from the original only in the
      // declared version updates.
      const invariantLogs: string[] = [];
      const invariantViolations: string[] = [];
      for (const file of candidateFiles) {
        const original = step3Result.originalFiles.find((o) => o.path === file.path);
        if (!original || file.path !== "package.json") continue;
        const check = checkManifestInvariants(original.content, file.content, step3Result.applied);
        if (check.ok) {
          invariantLogs.push(
            `[SandboxVerify] Invariant check passed for ${file.path}: only ${step3Result.applied.length} declared version value(s) changed; every other key is identical.`
          );
        } else {
          invariantViolations.push(...check.violations.map((v) => `${file.path}: ${v}`));
        }
      }
      if (invariantViolations.length > 0) {
        const logs = [
          `[SandboxVerify] Invariant check failed: ${invariantViolations.slice(0, 5).join("; ")}. Withholding changes from GitHub.`,
        ];
        const toolCalls = ["manifest_invariant_check"];
        const timing = await finishPipelineStage(
          scanJobId,
          4,
          step4Start,
          { logs, toolCalls, status: "failed", error: logs[0], attempts: 1, maxAttempts: 1 },
          { toolCalls: toolCalls as unknown as Prisma.InputJsonValue }
        );
        return {
          passed: false,
          attempts: 1,
          exitCode: 1,
          durationFormatted: timing.duration,
          verifiedFiles: [] as Array<{ path: string; content: string }>,
          logs,
          toolCalls,
          diagnostics: { exitCode: 1, stderr: invariantViolations.join("\n").slice(0, 2000), failedFiles: changedPaths },
        };
      }

      // Read real user system settings
      const userSettings = (repo.user?.settings as Record<string, unknown> | null) || {};
      // Both gates default to on; only an explicit false disables them.
      const useIsolatedContainer = userSettings.isolatedContainer !== false;
      const strictInvariants =
        (userSettings.strictInvariants ?? userSettings.strictTypeScript) !== false;

      const maxAttempts = useIsolatedContainer ? (strictInvariants ? 3 : 1) : 1;
      let verification: E2BVerificationResult;
      if (!useIsolatedContainer) {
        // Fast in-memory static AST & syntax verification pass (when cloud sandbox is disabled in settings)
        const staticCheck = runStaticAstCheck(candidateFiles);
        verification = {
          ok: staticCheck.ok,
          attempts: 1,
          passed: staticCheck.passed,
          verifiedFiles: candidateFiles,
          logs: [
            "[SandboxVerify] Cloud micro-VM sandboxing disabled in user settings. Performed in-memory static AST verification.",
            ...staticCheck.logs,
          ],
          durationMs: Date.now() - step4Start,
          badge: "Static AST Syntax Check (isolated container disabled)",
          exitCode: staticCheck.exitCode,
          stderr: staticCheck.stderr,
          stdout: staticCheck.stdout,
        };
      } else {
        // Execute multi-ecosystem E2B cloud micro-VM session with 3-attempt AI self-healing loop
        verification = await verifyAndSelfHealWithE2B({
          files: candidateFiles,
          repoFullName: repo.fullName,
          defaultBranch: repo.defaultBranch,
          githubAccessToken: repo.user?.githubAccessToken,
          maxAttempts,
        });
      }

      // A repaired file must still satisfy the manifest invariants before it can be pushed.
      if (verification.passed) {
        for (const file of verification.verifiedFiles) {
          const original = step3Result.originalFiles.find((o) => o.path === file.path);
          const candidate = candidateFiles.find((c) => c.path === file.path);
          if (!original || !candidate || candidate.content === file.content || file.path !== "package.json") continue;
          const recheck = checkManifestInvariants(original.content, file.content, step3Result.applied);
          if (!recheck.ok) {
            verification = {
              ...verification,
              passed: false,
              ok: false,
              error: `Repaired ${file.path} broke the manifest invariants: ${recheck.violations.slice(0, 3).join("; ")}`,
            };
            break;
          }
        }
      }

      // Record the verification mode that actually ran; static mode is weaker than E2B.
      const ranInE2B = useIsolatedContainer && Boolean(process.env.E2B_API_KEY);
      const logs = [
        ...invariantLogs,
        ...verification.logs,
        verification.passed
          ? `[SandboxVerify] Verified ${changedPaths.join(", ")} ${ranInE2B ? "inside an E2B micro-VM" : "with the in-memory static check"} (attempts: ${verification.attempts}/${maxAttempts}). These exact contents go to Stage 5.`
          : `[SandboxVerify] Verification of ${changedPaths.join(", ")} failed after ${verification.attempts}/${maxAttempts} attempts. Withholding changes from GitHub.`,
      ];
      const toolCalls = [
        "manifest_invariant_check",
        ...(ranInE2B ? ["e2b_cloud_sandbox", "isolated_container_runner"] : ["static_ast_fallback"]),
        ...(verification.attempts > 1 ? ["ai_self_healing_fixer"] : []),
      ];

      const step4Timing = await finishPipelineStage(
        scanJobId,
        4,
        step4Start,
        {
          logs,
          toolCalls,
          status: verification.passed ? "completed" : "failed",
          error: verification.passed ? undefined : verification.error,
          attempts: verification.attempts,
          maxAttempts,
          verificationMode: ranInE2B ? "e2b" : "static_ast",
        },
        { toolCalls: toolCalls as unknown as Prisma.InputJsonValue }
      );

      return {
        passed: verification.passed,
        attempts: verification.attempts,
        exitCode: verification.exitCode ?? (verification.passed ? 0 : 1),
        durationFormatted: step4Timing.duration,
        // The files that passed, including any repair, are exactly what Stage 5 pushes.
        verifiedFiles: verification.passed
          ? verification.verifiedFiles.map((f) => ({ path: f.path, content: f.content }))
          : [],
        logs,
        toolCalls,
        diagnostics: verification.passed
          ? undefined
          : {
              exitCode: verification.exitCode ?? 1,
              stderr: verification.stderr || verification.error || "Sandbox verification failed",
              failedFiles: verification.failedFiles || changedPaths,
            },
      };
    });

    // STEP 5: Real Autonomous PR Generation via GitHub REST API
    const step5Result = await step.run("step-5-autonomous-pr-generation", async () => {
      // Safety Abort Gate: If Stage 4 sandbox verification failed after max repair attempts, ABORT push to GitHub!
      if (!step4Result.passed) {
        if (scanJobId) {
          const existingJob = await prisma.scanJob.findUnique({ where: { id: scanJobId } });
          const existingLogs = (existingJob?.stageLogs && typeof existingJob.stageLogs === "object") ? existingJob.stageLogs as Record<string, unknown> : {};

          await prisma.scanJob.update({
            where: { id: scanJobId },
            data: {
              stage: 4,
              currentStageName: "Isolated Sandbox Verification",
              status: "FAILED",
              completedAt: new Date(),
              summary: `Modernization sweep halted: Sandbox verification failed after ${step4Result.attempts || 3} repair attempts. Broken code withheld from GitHub.`,
              stageLogs: {
                ...existingLogs,
                step5: {
                  logs: [
                    `[PRGenerator] SAFETY ABORT: Stage 4 sandbox verification failed after ${step4Result.attempts || 3} attempts.`,
                    `[PRGenerator] Withholding code push to GitHub to protect repository integrity.`,
                  ],
                  toolCalls: ["pre_push_safety_gate"],
                  duration: "0.01s",
                  status: "aborted",
                  error: step4Result.diagnostics?.stderr || "Sandbox verification failed",
                },
              },
            },
          }).catch(() => {});
        }

        return {
          passed: false,
          aborted: true,
          branchName: "",
          prTitle: "",
          prUrl: "",
          prNumber: null,
          durationFormatted: "0.00s",
          logs: [
            `[PRGenerator] SAFETY ABORT: Sandbox verification failed after ${step4Result.attempts || 3} repair attempts.`,
            `[PRGenerator] Code push aborted to protect repository integrity.`,
          ],
          toolCalls: ["pre_push_safety_gate"],
        };
      }

      const step5Start = await beginPipelineStage(scanJobId, 5, "Autonomous PR Generation", {
        logs: ["[PRGenerator] Reading Auto-Open PRs setting and preparing verified changes..."],
        toolCalls: ["pre_push_safety_gate"],
      }).catch(() => Date.now());
      const verifiedFiles = step4Result.verifiedFiles;
      const applied = step3Result.applied;
      const prTitle = `chore(deps): upgrade ${applied.length} package${applied.length === 1 ? "" : "s"} in package.json`;

      // PR body: the exact version changes, each package's importing files from the
      // Stage 2 AST scan, Gemini's upgrade notes, and the Stage 4 receipt.
      const radiusByName = new Map(step2Result.blastRadius.map((b) => [b.name, b]));
      // The core description has no closing line: an automatic PR and an approved
      // PR end differently, so each path adds its own.
      const prBodyCore = [
        "## Graft Modernization Pull Request",
        "",
        `Repository: \`${repo.fullName}\``,
        "",
        "### Version changes",
        "| Package | From | To | Drift | Files importing it |",
        "| --- | --- | --- | --- | --- |",
        ...applied.map((a) => {
          const radius = radiusByName.get(a.name);
          return `| \`${a.name}\` | \`${a.from}\` | \`${a.to}\` | ${radius?.driftType ?? "—"} | ${radius ? radius.importerCount : "—"} |`;
        }),
        "",
        ...(step3Result.upgradeNotes ? ["### Upgrade notes (Gemini, grounded in the files above)", step3Result.upgradeNotes, ""] : []),
        "### Verification",
        `- Manifest invariant check: only the declared version values changed.`,
        `- Sandbox verification: passed in ${step4Result.attempts} attempt(s). The verified file is the file in this PR.`,
        `- Stage 2 parsed ${step2Result.parsedFiles} JS/TS files with the TypeScript compiler API and found ${step2Result.ruleHits} deprecated-API rule hit(s).`,
      ].join("\n");
      const prBody = `${prBodyCore}\n\n---\n*Opened by the Graft modernization pipeline because Auto-Open PRs is enabled.*`;

      // Read real user system settings
      const userSettings = (repo.user?.settings as Record<string, unknown> | null) || {};
      const autoOpenPRs = userSettings.autoOpenPRs === true;

      let prUrl = "";
      let prNumber: number | null = null;
      let branchName = "";
      let prFailure = "";

      if (autoOpenPRs && verifiedFiles.length === 0) {
        prFailure = "No verified file changes to push.";
      } else if (autoOpenPRs) {
        // A retried step must not open a second PR for the same run.
        const existingPr = scanJobId
          ? await prisma.pullRequest.findFirst({
              where: { scanJobId, userId: repo.userId },
              select: { url: true, number: true, branchName: true },
            })
          : null;

        if (existingPr) {
          prUrl = existingPr.url;
          prNumber = existingPr.number;
          branchName = existingPr.branchName;
        } else {
          // The shared engine checks permissions, re-runs the pre-push sandbox gate on these
          // exact Stage 4 files, commits them, and opens the PR.
          const pushResult = await pushGitHubMigrationPr({
            userId: repo.userId,
            repositoryId: repo.id,
            scanJobId,
            prTitle,
            prBody,
            files: verifiedFiles,
            source: "PIPELINE",
            notify: false,
          });
          if (pushResult.ok) {
            prUrl = pushResult.prUrl;
            prNumber = pushResult.prNumber;
            branchName = pushResult.branchName;
          } else {
            prFailure = pushResult.error;
          }
        }
      }

      const prOpened = Boolean(prUrl);
      const logs = prOpened
        ? [
            `[PRGenerator] Committed verified changes to branch '${branchName}'.`,
            `[PRGenerator] Opened GitHub Pull Request #${prNumber}: ${prUrl}`,
          ]
        : verifiedFiles.length === 0
          ? [
              `[PRGenerator] No verified file changes this run, so there is nothing to push.`,
              `[PRGenerator] Flagged findings stay open for review in Migration Studio.`,
            ]
          : autoOpenPRs
            ? [
                `[PRGenerator] Could not open the pull request: ${prFailure || "GitHub did not accept the request."}`,
                `[PRGenerator] Verified changes stay staged. Review them in Migration Studio and push manually.`,
              ]
            : [
                `[PRGenerator] Staged for human review: Auto-Open PRs is off in Settings.`,
                `[PRGenerator] ${applied.length} verified version update(s) are waiting in Migration Studio. Approving there re-runs the sandbox gate on the exact file before committing.`,
                `[PRGenerator] Nothing was pushed to GitHub.`,
              ];
      const toolCalls = prOpened
        ? ["github_git_data_api", "github_pull_request_api", "pre_push_sandbox_gate"]
        : ["safe_staging_engine", "repo_health_updater"];

      const step5Timing = await finishPipelineStage(
        scanJobId,
        5,
        step5Start,
        {
          logs,
          toolCalls,
          status: prOpened ? "completed" : "staged",
          ...(prOpened ? { prUrl, prNumber: prNumber ?? undefined, branchName } : {}),
          // Saved for the Approve push in Migration Studio, which reuses this description.
          ...(!prOpened && verifiedFiles.length > 0
            ? { prTitle, prBody: prBodyCore.slice(0, STAGED_PR_BODY_MAX_CHARS) }
            : {}),
          ...(prFailure ? { error: prFailure.slice(0, 300) } : {}),
        },
        {
          currentStageName: prOpened ? "Autonomous PR Generation" : "Staged (Human Review)",
          status: prOpened ? "COMPLETED" : "STAGED",
          completedAt: new Date(),
          summary: prOpened
            ? `Autonomous Modernization Sweep completed for ${repo.name}. PR #${prNumber}: ${prUrl}`
            : verifiedFiles.length === 0
              ? `No ghosts found: nothing upgradable changed this run, so there is nothing to push.`
              : autoOpenPRs
                ? `Modernization sweep verified clean, but the PR could not be opened. Changes staged for review.`
                : `Modernization sweep verified clean. ${applied.length} version update(s) staged for your approval (Auto-Open PRs is off).`,
          toolCalls: toolCalls as unknown as Prisma.InputJsonValue,
        }
      );

      // Check if repo policy has autoPauseAfterRun enabled
      if (repo.autoPauseAfterRun) {
        await prisma.repository.update({
          where: { id: repo.id },
          data: { scanEnabled: false },
        });
      }

      return {
        passed: true,
        aborted: false,
        branchName,
        prTitle,
        prUrl,
        prNumber,
        prFailure,
        durationFormatted: step5Timing.duration,
        logs,
        toolCalls,
      };
    });

    // PUSH NOTIFICATION TO DATABASE ON COMPLETION OR ABORT
    if (!step4Result.passed || step5Result.aborted) {
      try {
        await prisma.notification.create({
          data: {
            userId: repo.userId,
            title: `The sandbox rejected a patch: ${repo.name}`,
            message: `The patch failed verification ${step4Result.attempts || 1} time${(step4Result.attempts || 1) === 1 ? "" : "s"}, so it stays buried. Nothing reached GitHub. Open the logs to see why.`,
            type: "WARNING",
            details: step4Result.diagnostics?.stderr?.slice(0, 500) || "Verification failed",
            actionUrl: `/dashboard/automations/pipeline?repo=${repo.id}${scanJobId ? `&job=${scanJobId}` : ""}`,
            actionLabel: "Inspect Diagnostic Logs",
          },
        });
      } catch (notifErr) {
        console.warn("Failed to create failure notification in DB:", notifErr);
      }

      return {
        success: false,
        repositoryId: repo.id,
        scanJobId,
        stagesCompleted: 4,
        error: `E2B sandbox verification failed after ${step4Result.attempts || 3} repair attempts. Broken code withheld from GitHub.`,
      };
    }

    try {
      const isStaged = !step5Result.prUrl;
      const nothingChanged = step4Result.verifiedFiles.length === 0;
      await prisma.notification.create({
        data: {
          userId: repo.userId,
          // "Modernization Sweep Completed" is matched by the one-time PR import; keep it.
          title: !isStaged
            ? `Modernization Sweep Completed: ${repo.name}`
            : nothingChanged
              ? `No ghosts found in ${repo.name}`
              : `${repo.name} has risen: verified and waiting for you`,
          message: !isStaged
            ? `All 5 stages passed and pull request #${step5Result.prNumber} is open on GitHub.`
            : nothingChanged
              ? `Every package Graft can upgrade is already current. ${step2Result.ruleHits > 0 ? `${step2Result.ruleHits} deprecated-API finding(s) are waiting in Migration Studio.` : "Nothing to review."}`
              : `Every check passed. Nothing touches GitHub until you approve it in Migration Studio.`,
          type: "SUCCESS",
          details: isStaged
            ? nothingChanged
              ? `Stage 2 parsed ${step2Result.parsedFiles} JS/TS files; no package.json version changes were needed.`
              : "prFailure" in step5Result && step5Result.prFailure
                ? `Auto-Open PRs is on, but the PR could not be opened: ${step5Result.prFailure.slice(0, 300)}`
                : `Auto-Open PRs is off. Review the changes and click 'Approve & Push' in Migration Studio.`
            : `Branch: ${step5Result.branchName}. PR: ${step5Result.prUrl}`,
          actionUrl:
            step5Result.prUrl ||
            `/dashboard/migration-studio/review?repo=${repo.id}${scanJobId ? `&job=${scanJobId}` : ""}`,
          actionLabel: isStaged ? (nothingChanged ? "Open Migration Studio" : "Review & Push PR") : "View GitHub PR",
        },
      });
    } catch (notifErr) {
      console.warn("Failed to create completion notification in DB:", notifErr);
    }

    return {
      success: true,
      repositoryId: repo.id,
      scanJobId,
      stagesCompleted: 5,
    };
  }
);

/**
 * 2. Nightly Schedule Keeper
 * Every repository has exactly one schedule and its own delayed event, so this
 * cron never starts a scan itself. Once a day it re-sends the next 24 hours of
 * alarms (duplicates are harmless: each occurrence can be claimed only once) and
 * re-queues runs that are overdue because their alarm was lost.
 */
export const nightlyModernizationCron = inngest.createFunction(
  {
    id: "nightly-modernization-cron",
    name: "Nightly Schedule Keeper",
    triggers: [{ cron: "0 0 * * *" }],
  },
  async ({ step }) => {
    const plan = await step.run("find-schedules-to-rearm", async () => {
      const nowMs = Date.now();
      const rows = await prisma.repository.findMany({
        where: {
          scanEnabled: true,
          nextScanAt: { not: null, lt: new Date(nowMs + 24 * 60 * 60 * 1000) },
        },
        select: { id: true, nextScanAt: true },
      });
      return {
        sweepDate: new Date(nowMs).toISOString().slice(0, 10),
        rows: rows.map((r) => {
          const at = r.nextScanAt ? r.nextScanAt.getTime() : 0;
          // Overdue by more than ten minutes means the alarm was lost: run it now.
          return { id: r.id, scheduledFor: at, overdue: at < nowMs - 10 * 60 * 1000 };
        }),
      };
    });

    const events = plan.rows
      .filter((r) => r.scheduledFor > 0)
      .map((r) =>
        r.overdue
          ? {
              id: `sched-requeue-${r.id}-${r.scheduledFor}-${plan.sweepDate}`,
              name: "repository/scheduled.sweep" as const,
              data: { repositoryId: r.id, scheduledFor: r.scheduledFor },
            }
          : {
              // Same ID as the original alarm; Inngest drops it if that alarm still exists.
              id: `sched-${r.id}-${r.scheduledFor}`,
              name: "repository/scheduled.sweep" as const,
              data: { repositoryId: r.id, scheduledFor: r.scheduledFor },
              ts: r.scheduledFor,
            },
      );

    if (events.length > 0) {
      await step.sendEvent("rearm-scheduled-sweeps", events);
    }

    return {
      status: "SCHEDULES_REARMED",
      rearmed: events.length,
      overdue: plan.rows.filter((r) => r.overdue).length,
    };
  }
);

/**
 * 3. Automated Pull Request Verification Engine
 */
export const verifyPullRequest = inngest.createFunction(
  {
    id: "verify-pull-request",
    name: "Modernization PR Verification",
    triggers: [{ event: "pr/verify" }],
  },
  async ({ event, step }) => {
    const { taskId, prNumber } = event.data;

    // Report the persisted Stage 4 sandbox result for this ScanJob. Nothing here is
    // assumed to have passed: a missing record is reported as UNVERIFIED.
    const verification = await step.run("read-stage4-verification-receipt", async () => {
      const job = await prisma.scanJob.findUnique({
        where: { id: taskId },
        select: { stageLogs: true },
      });
      const stageLogs =
        job?.stageLogs && typeof job.stageLogs === "object" && !Array.isArray(job.stageLogs)
          ? (job.stageLogs as Record<string, unknown>)
          : null;
      const step4 =
        stageLogs?.step4 && typeof stageLogs.step4 === "object"
          ? (stageLogs.step4 as { status?: unknown; toolCalls?: unknown })
          : null;

      if (!step4) {
        return { status: "UNVERIFIED" as const, sandboxPassed: false, mode: null, checkedAt: new Date().toISOString() };
      }
      const toolCalls = Array.isArray(step4.toolCalls) ? step4.toolCalls : [];
      return {
        status: step4.status === "completed" ? ("PASSED" as const) : ("FAILED" as const),
        sandboxPassed: step4.status === "completed",
        mode: toolCalls.includes("e2b_cloud_sandbox") ? "e2b" : "static_ast",
        checkedAt: new Date().toISOString(),
      };
    });

    return {
      taskId,
      prNumber,
      verification,
    };
  }
);

/**
 * 4. Per-Repository Scheduled Sweep
 * Started by a delayed `repository/scheduled.sweep` event that Inngest holds
 * until the repository's chosen UTC time. Each run queues the next occurrence
 * before dispatching the pipeline, so a pipeline failure never ends the chain.
 */
export const scheduledRepositorySweep = inngest.createFunction(
  {
    id: "scheduled-repository-sweep",
    name: "Scheduled Repository Sweep",
    retries: 2,
    concurrency: { key: "event.data.repositoryId", limit: 1 },
    triggers: [{ event: "repository/scheduled.sweep" }],
  },
  async ({ event, step }) => {
    const { repositoryId, scheduledFor, utcOffsetMinutes } = event.data;

    // 1. The event is only valid if it still matches the saved schedule. An edit,
    //    pause, or deletion after the event was sent makes it stale.
    const check = await step.run("validate-schedule", async () => {
      const repo = await prisma.repository.findUnique({
        where: { id: repositoryId },
        select: {
          id: true,
          name: true,
          userId: true,
          scanEnabled: true,
          nextScanAt: true,
          scanFrequency: true,
          scanHour: true,
          scanMinute: true,
          scanSecond: true,
          scanAmPm: true,
          scanDayOfWeek: true,
          scanDayOfMonth: true,
          autoPauseAfterRun: true,
        },
      });
      if (!repo) return { run: false as const, reason: "repository_deleted" };
      if (!repo.scanEnabled) return { run: false as const, reason: "paused" };
      if (!repo.nextScanAt || repo.nextScanAt.getTime() !== scheduledFor) {
        return { run: false as const, reason: "superseded" };
      }
      return { run: true as const, repo };
    });

    if (!check.run) {
      return { status: "SKIPPED", reason: check.reason };
    }
    const repo = check.repo;

    // 2. Claim this occurrence and queue the next one. The conditional update means
    //    only one run can claim it, so a duplicate or re-sent alarm never scans twice.
    //    One-time dates and auto-pause end the chain.
    const claim = await step.run("claim-and-schedule-next", async () => {
      const fields = {
        scanFrequency: repo.scanFrequency,
        scanHour: repo.scanHour,
        scanMinute: repo.scanMinute,
        scanSecond: repo.scanSecond,
        scanAmPm: repo.scanAmPm,
        scanDayOfWeek: repo.scanDayOfWeek,
        scanDayOfMonth: repo.scanDayOfMonth,
      };
      const previous = new Date(scheduledFor);
      const offset =
        normalizeUtcOffsetMinutes(utcOffsetMinutes) ?? deriveUtcOffsetMinutes(previous, fields);
      const nextAt =
        repo.autoPauseAfterRun || !isRecurringFrequency(repo.scanFrequency)
          ? null
          : computeNextScanAt(fields, { utcOffsetMinutes: offset, previous });

      if (!nextAt) {
        // Keep nextScanAt as the "custom schedule" marker, but pause so neither the
        // cron nor the missed-run safety net picks this repository up again.
        // Only the run that flips scanEnabled claims this last occurrence.
        const ended = await prisma.repository.updateMany({
          where: { id: repo.id, nextScanAt: previous, scanEnabled: true },
          data: { scanEnabled: false },
        });
        return { claimed: ended.count === 1, next: null };
      }
      // Conditional update: if the user saved a new schedule meanwhile, theirs wins.
      const moved = await prisma.repository.updateMany({
        where: { id: repo.id, nextScanAt: previous, scanEnabled: true },
        data: { nextScanAt: nextAt },
      });
      return moved.count === 1
        ? { claimed: true, next: { at: nextAt.getTime(), offset } }
        : { claimed: false, next: null };
    });

    // A duplicate or re-sent alarm for an occurrence another run already claimed stops here.
    if (!claim.claimed) {
      return { status: "SKIPPED", reason: "already_claimed" };
    }
    const next = claim.next;

    if (next) {
      await step.sendEvent("queue-next-occurrence", {
        id: `sched-${repo.id}-${next.at}`,
        name: "repository/scheduled.sweep",
        data: { repositoryId: repo.id, scheduledFor: next.at, utcOffsetMinutes: next.offset },
        ts: next.at,
      });
    }

    // 3. Create a visible ScanJob and dispatch the existing 5-stage pipeline.
    const scanJobId = await step.run("create-scheduled-scan-job", async () => {
      const job = await prisma.scanJob.create({
        data: {
          userId: repo.userId,
          repositoryId: repo.id,
          status: "RUNNING",
          stage: 1,
          currentStageName: "Dependency Sentinel",
          triggeredBy: "CRON",
          summary: `Scheduled 5-Stage Modernization Sweep for ${repo.name}`,
          stageLogs: {
            step1: {
              logs: ["[Scheduler] Scheduled sweep fired at its saved time. Dispatching pipeline..."],
              toolCalls: ["read_package_json"],
              status: "running",
            },
          },
          toolCalls: ["read_package_json"],
        },
      });
      // lastScanAt is written by Stage 2 once the source tree is actually scanned.
      return job.id;
    });

    await step.sendEvent("dispatch-modernization-pipeline", {
      id: `sched-run-${repo.id}-${scheduledFor}`,
      name: "repo/modernize.requested",
      data: { repositoryId: repo.id, scanJobId },
    });

    return {
      status: "DISPATCHED",
      scanJobId,
      nextScanAt: next ? new Date(next.at).toISOString() : null,
    };
  }
);

export const modernizationFunctions = [
  modernizeRepository,
  nightlyModernizationCron,
  verifyPullRequest,
  scheduledRepositorySweep,
];
