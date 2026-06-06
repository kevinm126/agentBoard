import { z } from "zod";

// Single source of truth for agentBoard's configurable defaults and the
// universal (non-configurable) enums. Imported by the local server (src/) and
// the MCP wrapper (mcp/).
//
// Unlike a fixed kanban, agentBoard's STATES are user-configurable at runtime
// via ~/.agentboard/config.json. So the state validator is *built* from the
// configured list (see buildStateSchema) rather than frozen here — these are
// only the out-of-the-box defaults.

// Default kanban states, ordered left -> right as columns. The first entry is
// the default state new tickets land in (unless config.default_state overrides).
export const DEFAULT_STATES = [
  "backlog",
  "todo",
  "in_progress",
  "done",
  "cancelled",
] as const;

// States treated as terminal — drives the UI Active/Done filtering.
export const DEFAULT_TERMINAL_STATES = ["done", "cancelled"] as const;

// Advisory label suggestions surfaced in the UI and skills. Never enforced —
// labels are a free-form, comma-separated string on each ticket.
export const DEFAULT_LABELS = [
  "bug",
  "feature",
  "chore",
  "docs",
  "refactor",
] as const;

// Default localhost port (7893 to avoid colliding with common dev servers).
export const DEFAULT_PORT = 7893;

// Default ticket-id prefix, e.g. TASK-001.
export const DEFAULT_TICKET_PREFIX = "TASK-";

// Universal enums — not project-specific, so these stay frozen and are also
// enforced as SQLite CHECK constraints in init.sql.
export const EFFORTS = ["xs", "s", "m", "l", "xl"] as const;
export type Effort = (typeof EFFORTS)[number];

export const PRIORITIES = [0, 1, 2, 3] as const;
export type Priority = (typeof PRIORITIES)[number];

// Zod schemas — re-exported so all consumers share validation behavior.
export const effortSchema = z.enum(EFFORTS);
export const prioritySchema = z.union([
  z.literal(0),
  z.literal(1),
  z.literal(2),
  z.literal(3),
]);

// Build a Zod enum validator from a configured state list. The server and MCP
// call this with config.states so every write is validated against the live set.
export const buildStateSchema = (states: readonly string[]) =>
  z.enum(states as unknown as [string, ...string[]]);
