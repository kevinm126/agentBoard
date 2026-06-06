# Contributing to agentBoard

Thanks for helping out! agentBoard is intentionally small — Bun + Hono + SQLite +
a vanilla-JS board + an MCP wrapper, with no build step.

## Layout

```
init.sql                 SQLite schema (tickets, comments, meta)
src/server.ts            Hono REST API + serves the board
src/config.ts            loads/validates ~/.agentboard/config.json
src/views/kanban.html    the whole UI (vanilla JS, Tailwind via CDN)
shared/schema.ts         defaults + Zod builders (single source of truth)
shared/types.ts          Ticket / Comment / Config types
mcp/index.ts             the MCP server (stdio → REST)
claude/skills/*          the Claude Code skills
claude/WORKFLOW.md       the generic workflow doc (served by read_workflow)
scripts/*                install / start / backup / uninstall
```

## Dev loop

```bash
bun install
bun run init-db          # one-time: create ~/.agentboard/agentboard.db
bun run start            # http://127.0.0.1:7893
```

Edit `src/views/kanban.html` and refresh — no build. Edit `src/server.ts` and
restart. Rebuild the MCP bundle after changing `mcp/` or `shared/`:

```bash
bun run build-mcp
```

Run the MCP directly for debugging (speaks JSON-RPC on stdio):

```bash
bun mcp/index.ts
```

## Conventions

- Keep it dependency-light and build-step-free.
- States, labels, and the ticket prefix stay **config-driven** — don't hardcode them.
- The server is the validation boundary: there's no DB `CHECK` on `state`, so every
  write is validated against `config.states` in `src/server.ts` and `mcp/index.ts`.
- agentBoard dogfoods its own board — capture issues with `/agentboard-capture`.

## Notes

- No DB migrations yet (`init.sql` is `IF NOT EXISTS`). Adding or removing a
  *column* later needs a manual migration; changing *states* needs none (they're
  config, not schema).
- The board loads Tailwind from a CDN — fine for a localhost tool (it prints a
  "not for production" warning in the console; that's expected).
