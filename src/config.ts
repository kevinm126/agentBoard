import { z } from "zod";
import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import {
  DEFAULT_STATES,
  DEFAULT_TERMINAL_STATES,
  DEFAULT_LABELS,
  DEFAULT_PORT,
  DEFAULT_TICKET_PREFIX,
} from "../shared/schema.ts";
import type { AgentBoardConfig } from "../shared/types.ts";

// Loads and validates ~/.agentboard/config.json — the single runtime source of
// truth for states, ticket prefix, port, and label suggestions. This is the
// linchpin of agentBoard's generalization: nightbored baked these into code, we
// read them from config so users customize without a rebuild.
//
// Resolution order for the config path: env AGENTBOARD_CONFIG, else
// ~/.agentboard/config.json. A missing file is fine (full defaults are used);
// an unparseable or schema-invalid file is fatal (clear message + exit 1).

function die(msg: string): never {
  console.error(`[agentboard] config error: ${msg}`);
  process.exit(1);
}

function expandHome(p: string): string {
  if (p === "~") return homedir();
  if (p.startsWith("~/")) return resolve(homedir(), p.slice(2));
  return p;
}

function formatIssues(err: z.ZodError): string {
  return err.issues
    .map((i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`)
    .join("\n");
}

const ConfigSchema = z.object({
  data_dir: z.string().min(1).default("~/.agentboard"),
  port: z.number().int().positive().default(DEFAULT_PORT),
  ticket_prefix: z.string().min(1).default(DEFAULT_TICKET_PREFIX),
  states: z
    .array(z.string().min(1))
    .min(1)
    .default([...DEFAULT_STATES]),
  terminal_states: z
    .array(z.string().min(1))
    .default([...DEFAULT_TERMINAL_STATES]),
  default_state: z.string().min(1).optional(),
  default_labels: z.array(z.string().min(1)).default([...DEFAULT_LABELS]),
  project_repo_path: z.string().default(""),
  workflow_path: z.string().default(""),
});

export function configPath(): string {
  return (
    process.env.AGENTBOARD_CONFIG ?? `${homedir()}/.agentboard/config.json`
  );
}

export function loadConfig(): AgentBoardConfig {
  const path = configPath();

  let raw: unknown = {};
  if (existsSync(path)) {
    try {
      raw = JSON.parse(readFileSync(path, "utf8"));
    } catch (e) {
      die(`failed to parse ${path}: ${(e as Error).message}`);
    }
  } else {
    console.error(`[agentboard] no config at ${path}; using defaults`);
  }

  const parsed = ConfigSchema.safeParse(raw);
  if (!parsed.success) {
    die(`invalid config at ${path}:\n${formatIssues(parsed.error)}`);
  }
  const cfg = parsed.data;

  const states = cfg.states;
  const default_state = cfg.default_state ?? states[0]!;
  const port = process.env.PORT ? Number(process.env.PORT) : cfg.port;

  // Cross-field validation the per-field schema can't express.
  if (!states.includes(default_state)) {
    die(
      `default_state "${default_state}" is not one of states [${states.join(", ")}]`,
    );
  }
  const offset = cfg.terminal_states.filter((s) => !states.includes(s));
  if (offset.length > 0) {
    die(
      `terminal_states [${offset.join(", ")}] not in states [${states.join(", ")}]`,
    );
  }
  if (!Number.isFinite(port) || port <= 0) {
    die(`invalid port: ${process.env.PORT ?? cfg.port}`);
  }

  return {
    data_dir: expandHome(cfg.data_dir),
    port,
    ticket_prefix: cfg.ticket_prefix,
    states,
    terminal_states: cfg.terminal_states,
    default_state,
    default_labels: cfg.default_labels,
    project_repo_path: cfg.project_repo_path
      ? expandHome(cfg.project_repo_path)
      : "",
    workflow_path: cfg.workflow_path ? expandHome(cfg.workflow_path) : "",
  };
}
