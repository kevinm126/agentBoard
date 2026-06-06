---
name: agentboard-capture
description: Drop a raw idea, bug, or TODO onto the agentBoard kanban fast. Use this skill when the user says "capture this", "make a ticket", "drop a ticket", "add to the board", "add to agentboard", "note this down", or describes something they want to remember to do. Optimized for speed — never asks follow-up questions, ~30 seconds. The ticket lands in the board's default state (e.g. backlog) via the `agentboard` MCP server; triage and execution happen later via /agentboard-triage and /agentboard-execute. Always actually create the ticket — never just describe it. Requires no config.
---

# /agentboard-capture

Fast ticket creation on agentBoard. ~30 seconds. No follow-up questions.

Read `~/.claude/skills/agentboard-shared/PROTOCOL.md` for the backend, MCP tools, field values, and body template. Then come back here.

## Steps

1. Take the freeform text from the user.
2. Extract a short title (≤ 60 chars) — the clearest single line.
3. Infer only if obvious (otherwise skip — triage adds rigor later):
   - `labels` — comma-separated tags (lean on the board's `default_labels`, but anything fits)
   - `type` — e.g. "fix the bug" → `fix`, "write the docs" → `docs`
   - `effort` — `xs`…`xl` if the size is clear
4. Build the body from the PROTOCOL.md template, filling **only `## Context`** with a one-paragraph synthesis of the user's text. Leave the rest as `{{empty — filled during triage}}`.
5. Call `create_ticket` with `title`, `body`, and any inferred `labels` / `type` / `effort`. **Omit `state`** — it defaults to the board's `default_state`.
6. Confirm in one line: ticket id + title + `http://127.0.0.1:7893`, then:
   > Run `/agentboard-triage` to vet it, or open the board to see it.

## Hard rule

**Never ask follow-up questions.** Capture is meant to be fast. If something is ambiguous, leave it blank — triage handles the rigor. If the user clearly wants more than one ticket from a single message ("ticket A and ticket B"), create each; otherwise one ticket per invocation.

## On error

If the MCP call fails with a connection error, the server is down:

```
cd <your agentBoard repo> && bun run start
```

Don't retry until the user confirms. Don't try to start it yourself.
