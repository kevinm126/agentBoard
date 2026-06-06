import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadConfig } from "../src/config.ts";
import {
  buildStateSchema,
  effortSchema,
  prioritySchema,
} from "../shared/schema.ts";

// agentBoard MCP wrapper — local stdio only. It exposes ticket operations to
// any MCP client (Claude Code, etc.) by forwarding to the localhost REST API.
// The state enum is built from ~/.agentboard/config.json so the tools advertise
// the user's configured states, never a hardcoded set.

const config = loadConfig();
const BASE = process.env.AGENTBOARD_URL ?? `http://127.0.0.1:${config.port}`;
const RESTART_HINT =
  "Is the agentBoard server running? Start it with `bun run start` in your agentBoard repo.";

const stateEnum = buildStateSchema(config.states);
const STATE_DIAGRAM = config.states.join(" → ");
const HINT =
  "New to this board? Call `read_workflow` first for the project's workflow conventions. ";

async function api<T = unknown>(path: string, init?: RequestInit): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      ...init,
      headers: { "Content-Type": "application/json", ...(init?.headers ?? {}) },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`agentBoard unreachable at ${BASE} (${msg}). ${RESTART_HINT}`);
  }
  const text = await res.text();
  if (!res.ok) {
    throw new Error(
      `agentBoard API ${res.status} ${init?.method ?? "GET"} ${path}: ${text.slice(0, 500)}`,
    );
  }
  if (!text) return undefined as T;
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new Error(`agentBoard returned non-JSON for ${path}: ${text.slice(0, 200)}`);
  }
}

async function fetchText(path: string): Promise<string> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`);
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    throw new Error(`agentBoard unreachable at ${BASE} (${msg}). ${RESTART_HINT}`);
  }
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`agentBoard API ${res.status} GET ${path}: ${text.slice(0, 500)}`);
  }
  return text;
}

function reply(value: unknown) {
  return {
    content: [
      {
        type: "text" as const,
        text: typeof value === "string" ? value : JSON.stringify(value, null, 2),
      },
    ],
  };
}

const server = new McpServer({ name: "agentboard", version: "0.1.0" });

server.tool(
  "list_tickets",
  HINT +
    "List agentBoard tickets, optionally filtered by state. Defaults to all. Read-only.",
  { state: stateEnum.optional() },
  async ({ state }) => {
    const q = state ? `?state=${encodeURIComponent(state)}` : "";
    return reply(await api(`/api/tickets${q}`));
  },
);

server.tool(
  "get_ticket",
  "Read one ticket by id, including its comments.",
  { id: z.string() },
  async ({ id }) => reply(await api(`/api/tickets/${encodeURIComponent(id)}`)),
);

server.tool(
  "create_ticket",
  HINT +
    `Create a ticket. Labels are a free-form comma-separated string. Defaults to state=${config.default_state}, priority=2.`,
  {
    title: z.string(),
    body: z.string().default(""),
    state: stateEnum.default(config.default_state),
    priority: prioritySchema.default(2),
    labels: z.string().optional(),
    type: z.string().optional(),
    effort: effortSchema.optional(),
  },
  async (input) =>
    reply(await api(`/api/tickets`, { method: "POST", body: JSON.stringify(input) })),
);

server.tool(
  "update_ticket",
  `Patch any subset of fields. Configured states: ${STATE_DIAGRAM}.`,
  {
    id: z.string(),
    title: z.string().min(1).optional(),
    body: z.string().optional(),
    state: stateEnum.optional(),
    priority: prioritySchema.optional(),
    labels: z.string().nullish(),
    type: z.string().nullish(),
    effort: effortSchema.nullish(),
    branch: z.string().nullish(),
    pr_url: z.string().url().nullish(),
    retrospective: z.string().nullish(),
  },
  async ({ id, ...patch }) =>
    reply(
      await api(`/api/tickets/${encodeURIComponent(id)}`, {
        method: "PATCH",
        body: JSON.stringify(patch),
      }),
    ),
);

server.tool(
  "delete_ticket",
  "Delete a ticket permanently. Rare — prefer moving it to a terminal state instead.",
  { id: z.string() },
  async ({ id }) =>
    reply(await api(`/api/tickets/${encodeURIComponent(id)}`, { method: "DELETE" })),
);

server.tool(
  "add_comment",
  "Add a comment to a ticket.",
  { ticket_id: z.string(), body: z.string().min(1) },
  async ({ ticket_id, body }) =>
    reply(
      await api(`/api/tickets/${encodeURIComponent(ticket_id)}/comments`, {
        method: "POST",
        body: JSON.stringify({ body }),
      }),
    ),
);

server.tool(
  "list_comments",
  "List all comments on a ticket, oldest first.",
  { ticket_id: z.string() },
  async ({ ticket_id }) =>
    reply(await api(`/api/tickets/${encodeURIComponent(ticket_id)}/comments`)),
);

server.tool(
  "read_workflow",
  "Read the project's agentBoard workflow conventions (served from WORKFLOW.md).",
  {},
  async () => reply(await fetchText("/api/workflow")),
);

const transport = new StdioServerTransport();
await server.connect(transport);
console.error(`[agentboard-mcp] local mode, base=${BASE}`);
