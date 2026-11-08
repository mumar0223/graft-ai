import { Inngest } from "inngest";

// Modernization Engine Inngest Event Schemas
export type InngestEvents = {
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
};

export const inngest = new Inngest({
  id: "graft-modernization-engine",
  name: "Graft Codebase Modernization Engine",
});
