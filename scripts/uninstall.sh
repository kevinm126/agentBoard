#!/usr/bin/env bash
# agentBoard uninstaller. Removes the Claude Code skills and the MCP registration.
#
# DOES NOT remove:
#   - Your data + config at ~/.agentboard/ (delete manually for a clean slate)
#   - This repo
#
# Run from the repo root:  ./scripts/uninstall.sh

set -euo pipefail

SKILLS_DST="$HOME/.claude/skills"
DATA_DIR="$HOME/.agentboard"
SKILLS=(agentboard-capture agentboard-list agentboard-triage agentboard-execute agentboard-shared)

step() { printf "\033[1;36m▸\033[0m %s\n" "$*"; }
ok()   { printf "  \033[1;32m✓\033[0m %s\n" "$*"; }
warn() { printf "  \033[1;33m!\033[0m %s\n" "$*"; }

step "Removing Claude Code skills"
for skill in "${SKILLS[@]}"; do
  if [ -d "$SKILLS_DST/$skill" ]; then
    rm -rf "$SKILLS_DST/$skill"
    ok "Removed $skill"
  else
    warn "$skill not found — skipping"
  fi
done

step "Unregistering MCP server"
if command -v claude >/dev/null 2>&1; then
  claude mcp remove agentboard --scope user >/dev/null 2>&1 && ok "Unregistered" || warn "MCP not registered or already removed"
else
  warn "claude CLI not found — remove the 'agentboard' MCP manually if needed"
fi

step "Stopping the server"
if pgrep -f "bun run src/server.ts" >/dev/null 2>&1; then
  pkill -f "bun run src/server.ts" || true
  ok "Server stopped"
else
  warn "Server not running"
fi

cat <<EOF

Uninstall complete.

Preserved (delete manually for a full wipe):
  - $DATA_DIR/   (your tickets + config)
  - This repo

To delete your data too:
  rm -rf $DATA_DIR
EOF
