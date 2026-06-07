#!/usr/bin/env bash
# Start the agentBoard server in the foreground. Bound to 127.0.0.1 — never
# reachable from the network. Run this in a separate terminal or a tmux pane.
set -euo pipefail
cd "$(dirname "$0")/.."
exec bun run src/server.ts
