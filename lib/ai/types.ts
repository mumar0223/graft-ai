export interface ToolCallItem {
  id: string;
  toolName: string;
  status: "calling" | "completed" | "error";
  summary?: string;
  icon?: string;
  args?: any;
  result?: any;
  files?: string[];
}

export interface SubAgentResultTab {
  id: string;
  title: string;
  type: "archeologist" | "ast_deprecation" | "dependency_tracer" | "migration_synth" | "codebase_doctor" | "custom";
  icon: string;
  summary: string;
  markdown: string;
  status?: "calling" | "completed" | "error";
  data?: any;
}

export interface ChatMessageItem {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  thinking?: string | null;
  toolCalls?: ToolCallItem[];
  subAgentTabs?: SubAgentResultTab[];
  createdAt: string;
}

export interface ConversationItem {
  id: string;
  title: string;
  repositoryId?: string | null;
  repositoryName?: string | null;
  updatedAt: string;
  createdAt: string;
  messageCount: number;
}

