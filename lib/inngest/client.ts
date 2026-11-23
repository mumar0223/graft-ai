import { Inngest } from "inngest";

// Modernization Engine Inngest Event Schemas
export type InngestEvents = {
  "repo/modernize.requested": {
    data: {
      repositoryId: string;
      scanJobId?: string;
    };
  };
  "repository/ingest": {
    data: {
      repositoryId: string;
      owner: string;
      repoName: string;
      defaultBranch?: string;
    };
  };
  "ast/scan.trigger": {
    data: {
      repositoryId: string;
      scanRunId?: string;
      fullAstScan?: boolean;
    };
  };
  "modernization/patch.generate": {
    data: {
      repositoryId: string;
      taskId: string;
      ruleIds: string[];
    };
  };
  "pr/verify": {
    data: {
      taskId: string;
      prNumber: number;
    };
  };
  /** Delayed per-repository sweep, delivered by Inngest at `ts` (no polling). */
  "repository/scheduled.sweep": {
    data: {
      repositoryId: string;
      /** UTC ms this occurrence was scheduled for; must still equal Repository.nextScanAt. */
      scheduledFor: number;
      /** Browser getTimezoneOffset() at save time, used for monthly calendar math. */
      utcOffsetMinutes?: number;
    };
  };
};

const isDev = process.env.NODE_ENV === "development" || !process.env.NODE_ENV;

export const inngest = new Inngest({
  id: "graft-modernization-engine",
  name: "Graft Codebase Modernization Engine",
  baseUrl: process.env.INNGEST_BASE_URL || (isDev ? "http://127.0.0.1:8288" : undefined),
  isDev,
});
