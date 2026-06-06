---
name: agentboard-triage
description: Skeptic-pass a raw ticket on agentBoard — surface counter-arguments, then either scope it forward (with acceptance criteria, labels, effort, branch suggestion) or cancel it with reasoning. Use this skill when the user says "triage", "vet this ticket", "review the backlog", "is this worth doing", "challenge this", or names a ticket id and asks for review. Conversational — the user has the final say on every survival call. Talks to the `agentboard` MCP server. Pairs with /agentboard-capture (raw → board) and /agentboard-execute (ready → done). Requires no config.
---

# /agentboard-triage

Interactive skeptic-pass on raw tickets. The user makes the final call.

Read `~/.claude/skills/agentboard-shared/PROTOCOL.md` first for the backend, MCP tools, field values, and body template.

## Steps

1. **Pick the ticket.** If the user named an id, use it. Otherwise `list_tickets(state=<the board's capture/default state, e.g. backlog>)`, present them, and ask which to take ("first" / "next" → most recently updated).
2. **Read it** via `get_ticket(id)`. Then surface **2–3 of the sharpest counter-arguments**. Be aggressive — try to talk the user out of it:
   - "What does this block? If nothing, why now?"
   - "What's the regression risk?"
   - "Real problem, or hypothetical?"
   - "Is there a smaller change that gets 80% of the value?"
3. **Optional second opinion.** If the user has an adversarial-review tool available (e.g. Codex, or another model), you *may* ask it to challenge the ticket and pass its take through under a `SECOND OPINION:` header. This is entirely optional — **skip it silently if no such tool is configured. Never hard-depend on an external CLI.**
4. **Conversational back-and-forth.** Listen to the pushback. The user has the final say.
5. **If it survives:** rewrite the body to fill `## Proposed Change` (specific, plain English) and `## Acceptance Criteria` (concrete, observable, checkbox list); put any counter-arguments / alternatives under `## Notes`. Then move it forward in one call:
   ```
   update_ticket(id, state="<next state, e.g. todo>", body=<rewritten>, labels=<csv>, effort=<xs|s|m|l|xl>, branch="<prefix>/<short-desc>")
   ```
   Branch prefix: pick from `feature/`, `fix/`, `chore/`, `docs/`, `refactor/`.
6. **If it doesn't:** record the reasoning under `## Notes`, then move it to a terminal state (e.g. `cancelled`). Don't delete — the rejection record is valuable.

## Hard rules

- **Never auto-decide.** The user weighs in on every survival call. Skeptic-pass is conversational, not automated.
- **One ticket at a time** unless the user says "do them all".
- **Fill the body fully** when scoping forward — no half-filled placeholders.
- **Don't start implementation here.** Triage stops at the "ready" state; `/agentboard-execute` takes it from there.

## On error

A connection error means the server is down:

```
cd <your agentBoard repo> && bun run start
```
