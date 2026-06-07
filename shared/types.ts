import type { Effort, Priority } from "./schema.ts";

// Wire-format types for the localhost REST API and the MCP wrapper. SQLite rows
// project directly to these — timestamps are unix epoch integers (seconds).

export interface Ticket {
  id: string;
  title: string;
  body: string;
  state: string; // a configured state; validated at the app layer, not the DB
  priority: Priority;
  labels: string | null; // free-form, comma-separated tags
  type: string | null; // optional free-form classifier (feature/fix/chore/...)
  effort: Effort | null;
  branch: string | null;
  pr_url: string | null;
  retrospective: string | null;
  created_at: number;
  updated_at: number;
}

export interface Comment {
  id: number;
  ticket_id: string;
  body: string;
  created_at: number;
}

// Shape of ~/.agentboard/config.json after loading + applying defaults.
export interface AgentBoardConfig {
  data_dir: string; // absolute (~ expanded); holds agentboard.db
  port: number;
  ticket_prefix: string;
  states: string[]; // ordered kanban columns
  terminal_states: string[]; // subset of states treated as done/closed
  default_state: string; // member of states; where new tickets land
  default_labels: string[]; // advisory label suggestions
  project_repo_path: string; // optional; used by the execute skill ("" if unset)
  workflow_path: string; // optional override for WORKFLOW.md ("" -> repo default)
}
