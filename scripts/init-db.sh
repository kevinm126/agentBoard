#!/usr/bin/env bash
# One-time DB initialization. Safe to re-run (schema uses IF NOT EXISTS / IGNORE).
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p "$HOME/.agentboard"
sqlite3 "$HOME/.agentboard/agentboard.db" < init.sql
echo "DB ready at $HOME/.agentboard/agentboard.db"
sqlite3 "$HOME/.agentboard/agentboard.db" ".tables"
