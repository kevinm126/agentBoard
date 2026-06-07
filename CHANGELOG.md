# Changelog

## 0.1.0 — initial release

The first cut of agentBoard: a local-first kanban board with a built-in MCP
server, so you and your coding agents share one board.

- **Local-first board** — Bun + Hono + SQLite, served at `http://127.0.0.1:7893`,
  bound to loopback only. Data is one SQLite file at `~/.agentboard/agentboard.db`.
- **Config-driven** — states, ticket prefix, port, and label suggestions all live
  in `~/.agentboard/config.json`; customize without a rebuild.
- **Kanban UI** (vanilla JS, zero build) — columns from your configured states,
  drag-to-change-state, a create modal, free-form label pills, All / Active / Done
  views, and an "Other" column so tickets in a removed state are never lost.
- **`agentboard` MCP server** (stdio) with 8 tools: `list_tickets`, `get_ticket`,
  `create_ticket`, `update_ticket`, `delete_ticket`, `add_comment`, `list_comments`,
  `read_workflow`.
- **Four Claude Code skills** — `capture`, `list`, `triage`, `execute`. `execute`
  is un-opinionated: it branches, commits, and runs checks, but enforces no PR gate.
- **Scripts** — one-command `install.sh`, plus `start` / `init-db` / `backup` /
  `uninstall`.
- **CLI** — `agentboard start | mcp | install | init-db | backup`, a single
  entrypoint that's `bunx`-ready once published.
- **CI** — GitHub Actions runs typecheck, MCP build, and shell-script lint on
  every PR.
