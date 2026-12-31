#!/usr/bin/env node
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { exitUsage } from "./exit-usage.mjs";
import { loadStabilityConfig, DEFAULT_CONFIG } from "./check-stability_config.mjs";
import { buildStability } from "./check-stability_graph.mjs";
import { computeMetrics } from "./check-stability_metrics.mjs";
import { exitCode, formatReport } from "./check-stability_format.mjs";

const EXIT_OK = 0;
const USAGE = `Usage: check-stability.mjs [options]
Stable Dependencies Principle: dependencies should point toward stable units.

Options:
  --root <dir>       Scan root (repeatable; default .)
  --include <glob>   Include glob (repeatable)
  --exclude <glob>   Exclude glob (repeatable)
  --unit <kind>      file | folder | group (default folder)
  --depth <n>        Folder depth when unit=folder (default 2)
  --margin <n>       Instability slack for stable→unstable (default 0.1)
  --hub-ca <n>       Hub afferent threshold (default 8)
  --hub-ce <n>       Hub efferent threshold (default 8)
  --links            Include relative Markdown link edges
  --config <file>    JSON config (default ${DEFAULT_CONFIG} when present)
  --json             Machine-readable output
  --strict           Fail on stable→unstable violations
  -h, --help         Show this help

Config keys: unit, depth, margin, hub_ca, hub_ce, include, exclude, roots, languages, extensions.
Unknown keys fail. Languages default to every adapter; files auto-detect by extension.
Group mode reads groups[].paths from .ai/architecture.json or
shared/architecture.json when present.
Abstractness (A) is out of scope; a future extension may add it.

Per unit: Ca (afferent), Ce (efferent), I = Ce/(Ca+Ce) (0 when both 0; 0 stable, 1 unstable).
Findings: stable→unstable edges, unit cycles, hubs (high Ca and Ce).
Exit: 0 ok/warnings, 1 cycles (always) or violations with --strict, 2 usage`;

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(EXIT_OK);
  }
  if (args.error) exitUsage(USAGE);
  const repoRoot = gitRoot() || process.cwd();
  const config = loadStabilityConfig(repoRoot, args);
  const model = buildStability(repoRoot, config);
  const report = computeMetrics(model, config);
  process.stdout.write(formatReport(report, { json: args.json, strict: args.strict }));
  for (const warning of model.warnings) {
    process.stderr.write(`check-stability: ${warning}\n`);
  }
  process.exit(exitCode(report, { strict: args.strict }));
}

function parseArgs(argv) {
  const args = blankArgs();
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (FLAG_BOOL[arg]) {
      args[FLAG_BOOL[arg]] = true;
      continue;
    }
    const stepped = applyArg({ args, argv, index, arg });
    if (stepped < 0) return { error: true };
    index = stepped;
  }
  return args;
}

function blankArgs() {
  return {
    roots: [],
    include: [],
    exclude: [],
    config: "",
    unit: "",
    depth: "",
    margin: "",
    hub_ca: "",
    hub_ce: "",
    links: false,
    json: false,
    strict: false,
  };
}

const FLAG_BOOL = {
  "--json": "json",
  "--strict": "strict",
  "--links": "links",
};

const FLAG_VALUE = {
  "--unit": "unit",
  "--depth": "depth",
  "--margin": "margin",
  "--hub-ca": "hub_ca",
  "--hub-ce": "hub_ce",
  "--config": "config",
};

function applyArg(ctx) {
  if (ctx.arg === "--root") return pushList(ctx.args.roots, ctx.argv, ctx.index);
  if (ctx.arg === "--include") return pushList(ctx.args.include, ctx.argv, ctx.index);
  if (ctx.arg === "--exclude") return pushList(ctx.args.exclude, ctx.argv, ctx.index);
  if (FLAG_VALUE[ctx.arg]) {
    const value = ctx.argv[ctx.index + 1];
    if (!value || value.startsWith("-")) return -1;
    ctx.args[FLAG_VALUE[ctx.arg]] = value;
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
