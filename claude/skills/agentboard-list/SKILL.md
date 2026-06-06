---
name: agentboard-list
description: Show what's on the agentBoard kanban — all tickets grouped by state, or a single state column. Use this skill when the user says "list", "show the board", "show the queue", "what's in todo", "what's in progress", "what tickets do I have", or any variation asking to see ticket state. Optionally takes a state name. Read-only — reads via the `agentboard` MCP server. Pairs with /agentboard-capture, /agentboard-triage, and /agentboard-execute. Requires no config.
---

# /agentboard-list

Show what's on the board. Read-only.

Read `~/.claude/skills/agentboard-shared/PROTOCOL.md` for the backend and MCP tools.

## Steps

1. Determine scope. If the user named a state, use it. Otherwise list **all** tickets grouped by state. States are configurable — accept whatever the board reports; don't assume specific names.
2. Call `list_tickets(state=<state>)`, or `list_tickets()` for all.
3. Format as a scannable list, one ticket per line, grouped under each state heading:
   ```
   TASK-001 · short title (≤60 chars) · labels · effort
   ```
   - If `branch` is set, append ` · branch=<branch>`.
   - If `pr_url` is set, append ` · PR=<url>`.
4. Show a count: `5 tickets in todo:` or `12 tickets total:`.
5. If a state is empty, say so plainly.

## Hard rule

**Read-only.** Don't move tickets, change fields, or add comments. Route actions to the right skill:

- Add a ticket → `/agentboard-capture`
- Vet a raw ticket → `/agentboard-triage`
- Start work → `/agentboard-execute`

## On error

A connection error means the server is down:

```
cd <your agentBoard repo> && bun run start
```
