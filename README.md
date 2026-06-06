# agentBoard

**The shared kanban board for you and your coding agents.** A local-first board
with a built-in MCP server: Claude Code (and any MCP client) and you organize the
same dev work on one board. Bun + SQLite, zero build step, localhost-only — no
SaaS, no account, no telemetry. Your tickets live in a single SQLite file at
`~/.agentboard/agentboard.db`.

![agentBoard kanban](docs/screenshot.png)

## Why

Markdown TODO lists have no board and nothing an agent can drive. GitHub Issues
mean a remote round-trip and no kanban. SaaS boards mean accounts, seats, and
your backlog on someone else's server. agentBoard is the smallest thing that
gives **both you and your agents** a real board: drag cards in the browser, or
have an agent capture, triage, and work tickets over MCP — same data, one file.

## Quick start

```bash
git clone https://github.com/kevinm126/agentBoard
cd agentBoard
./scripts/install.sh        # checks prereqs, inits the DB, installs skills, registers the MCP
# restart Claude Code so the skills + MCP load
bun run start               # serves the board on http://127.0.0.1:7893
```

Then, in any Claude Code session:

```
/agentboard-capture "my first ticket"
```

…and open <http://127.0.0.1:7893> to watch it appear.

## Prerequisites

| Tool | Why | Get it |
|------|-----|--------|
| [Bun](https://bun.com) 1.3+ | runtime, server, SQLite | <https://bun.com> |
| [Claude Code](https://claude.com/claude-code) | the agent + skills host | <https://claude.com/claude-code> |
| `sqlite3` | DB init / backups | ships with macOS & most Linux |
| `git` | the execute skill branches in your repo | — |

A second-opinion tool (e.g. Codex) is *optional* — triage uses it only if present.

## The MCP server

After install, the `agentboard` MCP server (local, stdio) exposes 8 tools to any
MCP client:

`list_tickets` · `get_ticket` · `create_ticket` · `update_ticket` ·
`delete_ticket` · `add_comment` · `list_comments` · `read_workflow`

`./scripts/install.sh` registers it with Claude Code automatically. To connect a
non-Claude client, point it at the built wrapper over stdio:

```
bun /path/to/agentBoard/mcp/dist/index.js
```

## The skills

| Skill | What it does |
|-------|--------------|
| `/agentboard-capture <text>` | Drop an idea / bug / TODO onto the board, fast — no questions. |
| `/agentboard-list [state]` | Show the board (all tickets, or one state). Read-only. |
| `/agentboard-triage [id]` | Vet a raw ticket: counter-arguments, then scope it forward or cancel. |
| `/agentboard-execute <id>` | Pick up a ticket, branch, implement to the criteria, run checks, advance it. |

`execute` is deliberately **un-opinionated**: it branches and commits, and opens
a PR only if you ask — no enforced draft gate, reviewer, or merge rule. Your
process is yours; describe it in `claude/WORKFLOW.md`.

## Configuration

Everything lives in `~/.agentboard/config.json`:

```json
{
  "port": 7893,
  "ticket_prefix": "TASK-",
  "states": ["backlog", "todo", "in_progress", "done", "cancelled"],
  "terminal_states": ["done", "cancelled"],
  "default_state": "backlog",
  "default_labels": ["bug", "feature", "chore", "docs", "refactor"],
  "project_repo_path": ""
}
```

**Custom states are the headline feature.** Want a review lane? Edit and restart:

```json
"states": ["inbox", "todo", "doing", "review", "shipped"],
"terminal_states": ["shipped"],
"default_state": "inbox"
```

The board columns, the MCP tools' state enum, and write-validation all follow
`states` — no rebuild. Tickets left in a removed state show up in an **"Other"**
column, so nothing is ever lost.

| Field | Default | Notes |
|-------|---------|-------|
| `port` | `7893` | server port; `PORT` env overrides |
| `ticket_prefix` | `TASK-` | ids like `TASK-001` |
| `states` | `backlog … cancelled` | ordered kanban columns |
| `terminal_states` | `done, cancelled` | drive the Active / Done filters |
| `default_state` | `backlog` | where new tickets land |
| `default_labels` | bug / feature / … | UI suggestions only, never enforced |
| `project_repo_path` | `""` | repo `/agentboard-execute` works in (prompted on first use) |

## Workflow doc

`claude/WORKFLOW.md` describes the flow and is served verbatim via the
`read_workflow` MCP tool and the dashboard's **Workflow** button. It's generic —
edit it to encode your branch / commit / PR conventions, and agents will follow them.

## Architecture

```
  kanban.html  ──HTTP──▶  Hono REST API  ──▶  ~/.agentboard/agentboard.db (SQLite)
                              ▲
  Claude Code  ──stdio──▶  agentboard MCP ┘    (talks to the same REST API)
```

~1,000 lines total, no build step, one SQLite file. The server binds to
`127.0.0.1` only — never reachable from the network.

## CLI

Once installed, the whole tool is under one command:

```bash
agentboard start      # run the board server
agentboard mcp        # run the MCP server on stdio
agentboard backup     # back up your data
agentboard help
```

Until it's published to npm, run it from the repo with Bun (`bun cli.ts start`, or
`bun run start`). Publishing — picking an npm name and running `npm publish` —
unlocks `bunx agentboard …` with no clone; that's a deliberate separate step.

## Backups & uninstall

```bash
bun run backup            # → ~/backups/agentboard-YYYY-MM-DD.db
./scripts/uninstall.sh    # removes skills + MCP registration; your data is preserved
```

## Roadmap

- Hosted / multi-user team mode (Postgres)
- Publish to npm for `bunx agentboard` (no-clone install)
- Richer board interactions

PRs welcome.

## License

MIT — see [LICENSE](LICENSE).
