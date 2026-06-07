#!/usr/bin/env bash
# Online-safe SQLite backup using .backup (handles an open WAL).
# Outputs to ~/backups/agentboard-YYYY-MM-DD.db
set -euo pipefail
mkdir -p "$HOME/backups"
DEST="$HOME/backups/agentboard-$(date +%F).db"
sqlite3 "$HOME/.agentboard/agentboard.db" ".backup '$DEST'"
echo "backed up to $DEST ($(wc -c < "$DEST" | tr -d ' ') bytes)"
