#!/usr/bin/env bun
// agentboard CLI — a thin dispatcher over the server, MCP, and setup scripts, so
// the whole tool runs under one command (and `bunx agentboard ...` once published).
import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = dirname(fileURLToPath(import.meta.url));
const VERSION = "0.1.0";

const HELP = `agentboard ${VERSION} — local-first kanban for you and your coding agents

Usage: agentboard <command>

  start      Run the board server (http://127.0.0.1:7893)
  mcp        Run the MCP server on stdio (for MCP clients)
  install    Set up the DB, skills, and MCP registration
  init-db    Initialize the SQLite database
  backup     Back up the database to ~/backups
  help       Show this help
  version    Print the version
`;

function bunRun(file: string, args: string[]): never {
  const r = spawnSync("bun", [resolve(ROOT, file), ...args], {
    stdio: "inherit",
    cwd: ROOT,
  });
  process.exit(r.status ?? 1);
}

function bashRun(script: string): never {
  const r = spawnSync("bash", [resolve(ROOT, "scripts", script)], {
    stdio: "inherit",
    cwd: ROOT,
  });
  process.exit(r.status ?? 1);
}

const SCRIPTS: Record<string, string> = {
  install: "install.sh",
  "init-db": "init-db.sh",
  backup: "backup.sh",
};

const [cmd = "help", ...rest] = process.argv.slice(2);

if (cmd === "start") bunRun("src/server.ts", rest);
else if (cmd === "mcp") bunRun("mcp/index.ts", rest);
else if (cmd in SCRIPTS) bashRun(SCRIPTS[cmd]!);
else if (cmd === "version" || cmd === "--version" || cmd === "-v") console.log(VERSION);
else if (cmd === "help" || cmd === "--help" || cmd === "-h") console.log(HELP);
else {
  console.error(`Unknown command: ${cmd}\n`);
  console.log(HELP);
  process.exit(1);
}
