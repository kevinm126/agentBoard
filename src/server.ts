import { Hono } from "hono";
import { Database } from "bun:sqlite";
import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { loadConfig } from "./config.ts";
import {
  buildStateSchema,
  effortSchema,
  prioritySchema,
} from "../shared/schema.ts";

// agentBoard local server: a Hono REST API over a single SQLite file, plus the
// kanban UI at `/`. Binds to 127.0.0.1 only — never network-reachable. The set
// of states is config-driven (no DB CHECK), so this layer is the integrity
// boundary: every write is validated against the configured state set.

const config = loadConfig();
const DB_PATH = `${config.data_dir}/agentboard.db`;
// create:false — fail loudly if the DB hasn't been initialized. Run
// `bun run init-db` (or ./scripts/install.sh) first.
const db = new Database(DB_PATH, { create: false, readwrite: true });
db.exec("PRAGMA journal_mode = WAL");
db.exec("PRAGMA foreign_keys = ON");

const STATE_SET = new Set<string>(config.states);
const stateSchema = buildStateSchema(config.states);

const KANBAN_HTML = readFileSync(`${import.meta.dir}/views/kanban.html`, "utf8");

const WORKFLOW_PATH =
  config.workflow_path || `${import.meta.dir}/../claude/WORKFLOW.md`;
const WORKFLOW_MD = existsSync(WORKFLOW_PATH)
  ? readFileSync(WORKFLOW_PATH, "utf8")
  : "# WORKFLOW.md not found\n\nExpected at claude/WORKFLOW.md in the agentBoard repo, or set `workflow_path` in ~/.agentboard/config.json.\n";

const TicketCreate = z.object({
  title: z.string().min(1),
  body: z.string().default(""),
  state: stateSchema.default(config.default_state),
  priority: prioritySchema.default(2),
  labels: z.string().optional(),
  type: z.string().optional(),
  effort: effortSchema.optional(),
});

const TicketPatch = z
  .object({
    title: z.string().min(1).optional(),
    body: z.string().optional(),
    state: stateSchema.optional(),
    priority: prioritySchema.optional(),
    labels: z.string().nullish(),
    type: z.string().nullish(),
    effort: effortSchema.nullish(),
    branch: z.string().nullish(),
    pr_url: z.string().url().nullish(),
    retrospective: z.string().nullish(),
  })
  .strict();

const PATCHABLE = new Set([
  "title",
  "body",
  "state",
  "priority",
  "labels",
  "type",
  "effort",
  "branch",
  "pr_url",
  "retrospective",
]);

// Monotonic ticket ids (TASK-001, TASK-002, ...) via the meta.next_id counter,
// allocated inside a transaction so concurrent creates never collide.
const issueId = db.transaction(() => {
  const cur = db.query("SELECT value FROM meta WHERE key='next_id'").get() as
    | { value: string }
    | null;
  if (!cur) throw new Error("meta.next_id missing — re-run init.sql");
  const n = parseInt(cur.value, 10);
  db.run("UPDATE meta SET value=? WHERE key='next_id'", [String(n + 1)]);
  return `${config.ticket_prefix}${String(n).padStart(3, "0")}`;
});

const app = new Hono();

app.onError((err, c) => {
  console.error(`[error] ${c.req.method} ${c.req.path}:`, err);
  if (err instanceof z.ZodError) {
    return c.json(
      { error: "validation failed", code: "INVALID", details: err.issues },
      400,
    );
  }
  return c.json({ error: err.message ?? "internal error", code: "INTERNAL" }, 500);
});

app.get("/", (c) => c.html(KANBAN_HTML));

app.get("/api/health", (c) => c.json({ ok: true, db: DB_PATH }));

// The UI fetches this on load to build its columns — the source of truth for
// the configured state set lives in config, not the client.
app.get("/api/config", (c) =>
  c.json({
    states: config.states,
    terminal_states: config.terminal_states,
    default_state: config.default_state,
    default_labels: config.default_labels,
    ticket_prefix: config.ticket_prefix,
  }),
);

app.get("/api/tickets", (c) => {
  const state = c.req.query("state");
  if (state && !STATE_SET.has(state)) {
    return c.json({ error: `invalid state: ${state}`, code: "INVALID_STATE" }, 400);
  }
  const rows = state
    ? db
        .query("SELECT * FROM tickets WHERE state=? ORDER BY priority ASC, updated_at DESC")
        .all(state)
    : db.query("SELECT * FROM tickets ORDER BY priority ASC, updated_at DESC").all();
  return c.json(rows);
});

app.get("/api/tickets/:id", (c) => {
  const id = c.req.param("id");
  const ticket = db.query("SELECT * FROM tickets WHERE id=?").get(id);
  if (!ticket) return c.json({ error: "not found", code: "NOT_FOUND" }, 404);
  const comments = db
    .query("SELECT * FROM comments WHERE ticket_id=? ORDER BY created_at")
    .all(id);
  return c.json({ ...(ticket as object), comments });
});

app.post("/api/tickets", async (c) => {
  const input = TicketCreate.parse(await c.req.json());
  const id = issueId();
  db.run(
    "INSERT INTO tickets (id,title,body,state,priority,labels,type,effort) VALUES (?,?,?,?,?,?,?,?)",
    [
      id,
      input.title,
      input.body,
      input.state,
      input.priority,
      input.labels ?? null,
      input.type ?? null,
      input.effort ?? null,
    ],
  );
  const created = db.query("SELECT * FROM tickets WHERE id=?").get(id);
  console.log(
    `[create] ${id} state=${input.state} priority=P${input.priority} title=${JSON.stringify(input.title)}`,
  );
  return c.json(created, 201);
});

app.patch("/api/tickets/:id", async (c) => {
  const id = c.req.param("id");
  const patch = TicketPatch.parse(await c.req.json());
  const fields = Object.keys(patch).filter((k) => PATCHABLE.has(k));
  if (fields.length === 0) {
    return c.json({ error: "empty patch", code: "EMPTY_PATCH" }, 400);
  }
  const sets = fields.map((k) => `${k}=?`).join(", ");
  const vals = fields.map(
    (k) => (patch as Record<string, string | number | null | undefined>)[k] ?? null,
  );
  const result = db.run(`UPDATE tickets SET ${sets} WHERE id=?`, [...vals, id]);
  if (result.changes === 0) {
    return c.json({ error: "not found", code: "NOT_FOUND" }, 404);
  }
  const updated = db.query("SELECT * FROM tickets WHERE id=?").get(id);
  console.log(`[patch] ${id} fields=${fields.join(",")}`);
  return c.json(updated);
});

app.delete("/api/tickets/:id", (c) => {
  const id = c.req.param("id");
  const r = db.run("DELETE FROM tickets WHERE id=?", [id]);
  if (r.changes === 0) {
    return c.json({ error: "not found", code: "NOT_FOUND" }, 404);
  }
  console.log(`[delete] ${id}`);
  return c.json({ ok: true });
});

app.post("/api/tickets/:id/comments", async (c) => {
  const id = c.req.param("id");
  const { body } = z
    .object({ body: z.string().min(1) })
    .parse(await c.req.json());
  const ticket = db.query("SELECT id FROM tickets WHERE id=?").get(id);
  if (!ticket) return c.json({ error: "not found", code: "NOT_FOUND" }, 404);
  const r = db.run("INSERT INTO comments (ticket_id, body) VALUES (?,?)", [id, body]);
  console.log(`[comment] ${id} len=${body.length}`);
  return c.json({ id: Number(r.lastInsertRowid), ticket_id: id, body }, 201);
});

app.get("/api/tickets/:id/comments", (c) => {
  const id = c.req.param("id");
  const rows = db
    .query("SELECT * FROM comments WHERE ticket_id=? ORDER BY created_at")
    .all(id);
  return c.json(rows);
});

// Generic, editable dev-workflow doc — served verbatim so humans (dashboard
// link) and agents (read_workflow MCP tool) read the same source of truth.
app.get("/api/workflow", (c) => {
  return new Response(WORKFLOW_MD, {
    headers: { "Content-Type": "text/markdown; charset=utf-8" },
  });
});

console.log(`agentBoard listening on http://127.0.0.1:${config.port}`);

export default { port: config.port, hostname: "127.0.0.1", fetch: app.fetch };
