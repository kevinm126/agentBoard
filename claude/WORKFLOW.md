# agentBoard Workflow

This board tracks your development work — for you and your coding agents. Both
read and write the same tickets: you via the kanban at <http://127.0.0.1:7893>,
agents via the `agentboard` MCP server.

## States

The default flow is:

```
backlog → todo → in_progress → done        (cancelled is an off-ramp)
```

- **backlog** — captured, not yet vetted. New tickets land here.
- **todo** — vetted and ready to pick up.
- **in_progress** — being worked on.
- **done** — finished.
- **cancelled** — dropped, with a reason in the ticket body.

States are **yours to change** — edit `states`, `default_state`, and
`terminal_states` in `~/.agentboard/config.json` and restart the server. Add a
`review` lane, rename `todo`, whatever fits your process.

## The skills

- `/agentboard-capture <text>` — drop an idea / bug / TODO onto the board, fast.
- `/agentboard-list [state]` — see what's on the board.
- `/agentboard-triage [id]` — vet a raw ticket: surface counter-arguments, then
  scope it forward with acceptance criteria, or cancel it.
- `/agentboard-execute <id>` — pick up a ticket, branch, implement to the
  acceptance criteria, run checks, and advance it.

## Git & PRs — your call

agentBoard does **not** impose a git, PR, or merge process. `/agentboard-execute`
branches and commits, and can open a PR if you ask — but there's no required
draft gate, reviewer, or merge rule.

> _Edit this section to describe your own branch naming, commit style, and how PRs
> get reviewed and merged. Agents read this file via the `read_workflow` MCP tool,
> so whatever you write here becomes the convention they follow._

## Field values

- **priority** — `0`–`3` (P0 urgent … P3 eventual), default P2.
- **labels** — free-form, comma-separated (e.g. `bug, auth`).
- **effort** — `xs` / `s` / `m` / `l` / `xl`, optional.
