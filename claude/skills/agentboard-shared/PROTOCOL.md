# agentBoard shared protocol

Referenced by `/agentboard-capture`, `/agentboard-list`, `/agentboard-triage`, and `/agentboard-execute`. Don't invoke this directly.

## Backend

- Server: `http://127.0.0.1:7893` (Bun + SQLite). The port is configurable — see Config.
- MCP server: `agentboard` (registered at user scope; talks HTTP to the localhost server).
- Database: `~/.agentboard/agentboard.db` — one SQLite file holding all your tickets.
- Source: wherever you cloned the agentBoard repo.

If an MCP call fails with a connection error, the server isn't running. Tell the user:

```
cd <your agentBoard repo> && bun run start
```

Don't try to start it yourself — it would die when your shell exits.

## Config — `~/.agentboard/config.json`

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

- `states` / `default_state` are **user-configurable** — never assume the defaults. Read the live set from `read_workflow` or from `list_tickets` output.
- `${PROJECT_REPO_PATH}` in skill instructions resolves to `project_repo_path`.
- Env overrides: `AGENTBOARD_URL` (server base URL), `AGENTBOARD_CONFIG` (config file path).
- If `project_repo_path` is empty and a skill needs it (`/agentboard-execute`), prompt the user once, save it to the config, and continue.

> The MCP process reads this config when it starts. If you change `config.json` and restart the server but not Claude Code, the MCP's advertised states can be stale until Claude Code restarts — writes are still validated server-side either way.

## MCP tools

- `list_tickets(state?)` → array
- `get_ticket(id)` → ticket + comments
- `create_ticket(title, body?, state?, priority?, labels?, type?, effort?)` → new ticket (state defaults to the board's `default_state`)
- `update_ticket(id, ...patch)` → patches any field, including `state`, `branch`, `pr_url`, `retrospective`
- `delete_ticket(id)` → rare; prefer moving to a terminal state
- `add_comment(ticket_id, body)` → append a comment
- `list_comments(ticket_id)` → comments, oldest first
- `read_workflow()` → the project's `WORKFLOW.md`

## States

Default flow: `backlog → todo → in_progress → done`, with `cancelled` as an off-ramp. Configurable — read the live set, don't hardcode.

## Field values

- `priority`: `0` (P0/urgent) … `3` (P3/eventual); default `2`.
- `effort`: `xs`, `s`, `m`, `l`, `xl` (optional).
- `labels`: **free-form, comma-separated** string (e.g. `bug, auth`). Suggest from `default_labels`, but anything is allowed.
- `type`: free-form (e.g. `feature`, `fix`, `chore`) — optional.

## Ticket body template

```markdown
## Context
{{1-paragraph context from the user's request}}

## Proposed Change
{{empty — filled during triage}}

## Acceptance Criteria
- [ ] {{empty — filled during triage}}

## Notes
{{optional — risks, alternatives, links}}

## Links
```

## Working in parallel

Multiple agents can use the board at once; there's no lock. If two of you might touch the same files, coordinate with `add_comment` on the relevant tickets. agentBoard does not enforce any merge process — that's the user's to define (see `WORKFLOW.md`).
