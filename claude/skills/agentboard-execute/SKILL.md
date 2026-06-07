---
name: agentboard-execute
description: Take a ticket on agentBoard from ready to done — move it to in_progress, branch, implement strictly to the acceptance criteria, commit as you go, run the project's checks, and advance the ticket. Use this skill when the user says "execute TASK-XXX", "work on TASK-XXX", "implement TASK-XXX", "ship TASK-XXX", "take this ticket", or names a ticket id and asks to start work. UN-OPINIONATED about git — it does NOT enforce a PR gate, a reviewer, or any merge process, and may optionally open a PR only if the user explicitly asks. Requires `project_repo_path` in ~/.agentboard/config.json — prompts once on first use if missing.
---

# /agentboard-execute

Take a ticket through to done. Un-opinionated: you do the work and advance the ticket. The git / PR / merge process is the user's to define (see `WORKFLOW.md`) — this skill imposes none.

Read `~/.claude/skills/agentboard-shared/PROTOCOL.md` first for the backend, MCP tools, and config.

## Step 0: Resolve the repo

Read `~/.agentboard/config.json`. If `project_repo_path` is missing or empty:

- Ask once: "Which repo should I work in? (absolute path)"
- Save the answer to `~/.agentboard/config.json` and tell the user they won't be asked again.

Set `${PROJECT_REPO_PATH}` to that value.

## Steps

1. `get_ticket(id)` — read the full ticket and its acceptance criteria.
2. **Confirm scope** with the user: restate the acceptance criteria in plain English and ask whether they're ready or want to adjust. This is a light check, not a gate.
3. Move it and record the branch:
   ```
   update_ticket(id, state="in_progress", branch="<prefix>/<short-desc>")
   ```
   Use the branch from the ticket if it has one; otherwise derive a sensible `feature|fix|chore/short-desc`.
4. **Branch from the default branch:**
   ```
   cd ${PROJECT_REPO_PATH}
   git checkout <default-branch>     # detect it (e.g. main or master) — don't assume
   git pull
   git checkout -b <branch>
   ```
5. **Implement strictly to the acceptance criteria.** No scope creep, no "while I'm here" refactors. If you spot unrelated issues, note them for `/agentboard-capture` rather than fixing them now.
6. **Commit as you go** — small, focused commits. Conventional Commits (`feat:`, `fix:`, `chore:`, …) are a good default but not required.
7. **Run the project's checks if they exist** — detect and run lint / build / test from `package.json` scripts, a `Makefile`, etc. Fix failures before handing back (basic hygiene). There is no forbidden-command list — use your judgment.
8. **Advance the ticket** to the next state (e.g. `in_progress → done`, or to a review state if the board has one). Optionally set a one-line `retrospective`.
9. **Optional, user-driven PR.** If the user asks, you may push the branch and open a PR (`gh pr create`). agentBoard neither requires nor forbids PRs, draft status, reviewers, or any specific merge process — follow whatever the user or `WORKFLOW.md` specifies.

## Guidance (not gates)

- Prefer small, focused changes — ideally one logical change per ticket. If the diff is ballooning, check in with the user.
- Never commit secrets.

## On error

A connection error means the server is down:

```
cd <your agentBoard repo> && bun run start
```
