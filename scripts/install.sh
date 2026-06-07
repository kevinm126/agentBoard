#!/usr/bin/env bash
# agentBoard installer. Idempotent — safe to re-run. Installs:
#   - SQLite DB at ~/.agentboard/agentboard.db
#   - Per-machine config at ~/.agentboard/config.json (from config/config.example.json)
#   - Claude Code skills at ~/.claude/skills/agentboard-*/
#   - Built MCP wrapper at mcp/dist/index.js
#   - MCP server registration via `claude mcp add` (user scope)
#
# Does NOT touch ~/.claude/CLAUDE.md — your global config is yours. The workflow
# lives in claude/WORKFLOW.md, served via the `read_workflow` MCP tool and the
# dashboard's "Workflow" link.
#
# Requirements: Bun 1.3+ (https://bun.com), Claude Code CLI (`claude`), sqlite3.
# Run from the repo root:  ./scripts/install.sh

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SKILLS_SRC="$ROOT/claude/skills"
SKILLS_DST="$HOME/.claude/skills"
DATA_DIR="$HOME/.agentboard"
DB_PATH="$DATA_DIR/agentboard.db"
CONFIG_PATH="$DATA_DIR/config.json"
SKILLS=(agentboard-capture agentboard-list agentboard-triage agentboard-execute agentboard-shared)

step() { printf "\033[1;36m▸\033[0m %s\n" "$*"; }
ok()   { printf "  \033[1;32m✓\033[0m %s\n" "$*"; }
warn() { printf "  \033[1;33m!\033[0m %s\n" "$*"; }
die()  { printf "\033[1;31m✗\033[0m %s\n" "$*" >&2; exit 1; }

# ─── prerequisites ──────────────────────────────────────────────────────────
step "Checking prerequisites"
command -v bun     >/dev/null 2>&1 || die "bun not found. Install: https://bun.com"
command -v claude  >/dev/null 2>&1 || die "claude (Claude Code CLI) not found. Install: https://claude.com/claude-code"
command -v sqlite3 >/dev/null 2>&1 || die "sqlite3 not found (ships with macOS / most Linux)"
ok "bun $(bun --version), claude installed, sqlite3 $(sqlite3 --version | awk '{print $1}')"

# ─── 1. install bun deps ────────────────────────────────────────────────────
step "Installing dependencies"
cd "$ROOT" && bun install --silent
ok "bun deps installed"

# ─── 2. init DB ─────────────────────────────────────────────────────────────
step "Initializing SQLite DB"
mkdir -p "$DATA_DIR"
[ -f "$DB_PATH" ] && warn "DB already exists at $DB_PATH — re-running schema (idempotent)"
sqlite3 "$DB_PATH" < "$ROOT/init.sql"
ok "DB ready at $DB_PATH"

# ─── 3. write per-machine config ────────────────────────────────────────────
step "Writing config"
if [ ! -f "$CONFIG_PATH" ]; then
  cp "$ROOT/config/config.example.json" "$CONFIG_PATH"
  ok "Config written to $CONFIG_PATH (edit to customize states, prefix, port)"
else
  ok "Config already exists at $CONFIG_PATH (preserving)"
fi

# ─── 4. install skills ──────────────────────────────────────────────────────
step "Installing ${#SKILLS[@]} Claude Code skills to $SKILLS_DST"
mkdir -p "$SKILLS_DST"
for skill in "${SKILLS[@]}"; do
  rm -rf "$SKILLS_DST/$skill"
  cp -r "$SKILLS_SRC/$skill" "$SKILLS_DST/$skill"
  ok "$skill"
done

# ─── 5. build MCP wrapper ───────────────────────────────────────────────────
step "Building MCP wrapper"
cd "$ROOT/mcp"
bun build index.ts --outfile dist/index.js --target bun >/dev/null
ok "Built mcp/dist/index.js ($(wc -c < dist/index.js | tr -d ' ') bytes)"

# ─── 6. register MCP with Claude Code ───────────────────────────────────────
step "Registering MCP server with Claude Code (user scope)"
if claude mcp list 2>&1 | grep -q "^agentboard:"; then
  warn "agentboard MCP already registered — removing and re-adding"
  claude mcp remove agentboard --scope user >/dev/null 2>&1 || true
fi
claude mcp add agentboard --scope user --transport stdio -- bun "$ROOT/mcp/dist/index.js" >/dev/null
ok "Registered: bun $ROOT/mcp/dist/index.js"

# ─── 7. verify ──────────────────────────────────────────────────────────────
step "Verifying"
sleep 1
if claude mcp list 2>&1 | grep -q "agentboard.*Connected"; then
  ok "MCP shows ✓ Connected"
else
  warn "MCP not Connected yet — start the server (below), then re-check: claude mcp list"
fi

# ─── 8. final instructions ──────────────────────────────────────────────────
PORT="$(grep -oE '"port"[[:space:]]*:[[:space:]]*[0-9]+' "$CONFIG_PATH" | grep -oE '[0-9]+' | head -1 || echo 7893)"
cat <<EOF


╔══════════════════════════════════════════════════════════════════════╗
║   ⚠  RESTART CLAUDE CODE NOW (quit and reopen)                        ║
║   Slash commands won't appear until you restart — a Claude Code       ║
║   limitation, not an agentBoard bug.                                  ║
╚══════════════════════════════════════════════════════════════════════╝

After restarting Claude Code:

  1. Start the server (separate terminal or tmux pane):
       cd $ROOT && bun run start

  2. Open the board:
       http://127.0.0.1:${PORT}

  3. In any Claude Code session, drop your first ticket:
       /agentboard-capture "my first ticket"
       → it appears on the board.

Customize states / prefix / port:  $CONFIG_PATH
Workflow doc (read_workflow tool):  $ROOT/claude/WORKFLOW.md
Back up your data:                  bun run backup
Uninstall:                          ./scripts/uninstall.sh
EOF
