#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { exitUsage } from "./exit-usage.mjs";
import { loadArchitectureConfig, DEFAULT_CONFIG } from "./check-architecture_config.mjs";
import { buildArchitecture, groupCycles } from "./check-architecture_graph.mjs";
import { collectFindings } from "./check-architecture_findings.mjs";
import { exitCode, formatReport } from "./check-architecture_format.mjs";

const EXIT_OK = 0;
const USAGE = `Usage: check-architecture.mjs [options]
Layered feature-group architecture check (imports + markdown links).

Options:
  --root <dir>       Scan root (repeatable; default .)
  --include <glob>   Include glob (repeatable)
  --exclude <glob>   Exclude glob (repeatable)
  --config <file>    JSON config (default ${DEFAULT_CONFIG} when present)
  --json             Machine-readable findings
  --strict           Promote warnings to errors
  --advisory         Exit 0 even when errors are reported
  -h, --help         Show this help

Config keys: groups, rules, exclude, include, roots, edges, advisory, languages, extensions.
Languages default to every adapter; files auto-detect by extension.
Group: { name, paths, layer, kind: part|feature-group|feature|entry }.
Rules: max_loose_shared, min_cohesion, together_threshold, single_user_ok.
Edges: { import, link } booleans. Unknown keys fail.

Exit: 0 ok or warnings-only (or advisory), 1 errors (or strict warns), 2 usage/config`;

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(EXIT_OK);
  }
  if (args.error) exitUsage(USAGE);
  const repoRoot = gitRoot() || process.cwd();
  const config = loadArchitectureConfig(repoRoot, args);
  const model = buildArchitecture(repoRoot, config);
  model.cycles = groupCycles(model.groupEdges, model.fileEdges, model.membership);
  const findings = collectFindings(model, config.rules);
  const options = {
    json: args.json,
    strict: args.strict,
    advisory: args.advisory || config.advisory,
  };
  process.stdout.write(formatReport(findings, options));
  for (const warning of model.warnings) {
    process.stderr.write(`check-architecture: ${warning}\n`);
  }
  process.exit(exitCode(findings, options));
}

function parseArgs(argv) {
  const args = {
    roots: [],
    include: [],
    exclude: [],
    config: "",
    json: false,
    strict: false,
    advisory: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--json") {
      args.json = true;
      continue;
    }
    if (arg === "--strict") {
      args.strict = true;
      continue;
    }
    if (arg === "--advisory") {
      args.advisory = true;
      continue;
    }
    const stepped = applyArg({ args, argv, index, arg });
    if (stepped < 0) return { error: true };
    index = stepped;
  }
  return args;
}

function applyArg(ctx) {
  if (ctx.arg === "--root") return pushList(ctx.args.roots, ctx.argv, ctx.index);
  if (ctx.arg === "--include") return pushList(ctx.args.include, ctx.argv, ctx.index);
  if (ctx.arg === "--exclude") return pushList(ctx.args.exclude, ctx.argv, ctx.index);
  if (ctx.arg === "--config") {
    const value = ctx.argv[ctx.index + 1];
    if (!value || value.startsWith("-")) return -1;
    ctx.args.config = value;
    return ctx.index + 1;
  }
  return -1;
}

function pushList(list, argv, index) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return -1;
  list.push(value);
  return index + 1;
}

function gitRoot() {
  const ran = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (ran.status !== 0) return "";
  return ran.stdout.trim();
}

const running = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (running) main(process.argv.slice(2));

export { main, USAGE, EXIT_OK };
