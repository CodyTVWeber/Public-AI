#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { exitUsage } from "./exit-usage.mjs";
import { parseJson } from "./parse-json.mjs";
import { collectGraph, findCycles } from "./check-import-cycles_graph.mjs";

const EXIT_OK = 0;
const EXIT_CYCLES = 1;
const DEFAULT_CONFIG = ".ai/import-cycles.json";
const DEFAULT_INCLUDE = ["**/*.{mjs,js,cjs}"];
const DEFAULT_EXCLUDE = [
  "**/node_modules/**",
  "**/.git/**",
  "**/dist/**",
  "**/build/**",
  "**/coverage/**",
  "**/.public-ai/**",
];
const USAGE = `Usage: check-import-cycles.mjs [options]
Detect circular relative imports among JS modules.

Options:
  --root <dir>       Scan root (repeatable; default .)
  --include <glob>   Include glob (repeatable; default **/*.{mjs,js,cjs})
  --exclude <glob>   Exclude glob (repeatable; defaults skip node_modules, .git, dist, build, coverage, .public-ai)
  --config <file>    JSON config (default .ai/import-cycles.json when present)
  --json             Machine output: {cycles,warnings}
  -h, --help         Show this help

Config keys: roots, include, exclude (arrays of strings). CLI flags override the same keys.
Relative specifiers only (./ ../). Tries exact, .mjs/.js/.cjs, then index.*.
Bare and package specifiers are ignored. Unresolved relative paths warn, never fail.

Scanner limits: not a full parser. Skips line and block comments and string or template interiors
where feasible. Misses concatenated paths, non-literal import(), and import.meta.resolve.

Exit: 0 none, 1 cycles, 2 usage`;

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(EXIT_OK);
  }
  if (args.error) exitUsage(USAGE);
  const repoRoot = gitRoot() || process.cwd();
  const config = loadConfig(repoRoot, args);
  const graph = collectGraph(repoRoot, config);
  const cycles = findCycles(graph.edges);
  publish({ cycles, warnings: graph.warnings, json: args.json });
  process.exit(cycles.length ? EXIT_CYCLES : EXIT_OK);
}

function publish(report) {
  if (report.json) {
    process.stdout.write(`${JSON.stringify({ cycles: report.cycles, warnings: report.warnings }, null, 2)}\n`);
    return;
  }
  for (const warning of report.warnings) process.stderr.write(`check-import-cycles: ${warning}\n`);
  for (const cycle of report.cycles) process.stdout.write(`${cycle.join(" -> ")}\n`);
}

function parseArgs(argv) {
  const args = { roots: [], include: [], exclude: [], config: "", json: false };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--json") {
      args.json = true;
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

function loadConfig(repoRoot, args) {
  const file = resolveConfigPath(repoRoot, args.config);
  const fromFile = file ? readConfigFile(file) : {};
  return {
    roots: pickList(args.roots, fromFile.roots, ["."]),
    include: pickList(args.include, fromFile.include, DEFAULT_INCLUDE),
    exclude: pickList(args.exclude, fromFile.exclude, DEFAULT_EXCLUDE),
  };
}

function resolveConfigPath(repoRoot, explicit) {
  if (explicit) return resolve(repoRoot, explicit);
  const fallback = join(repoRoot, DEFAULT_CONFIG);
  return existsSync(fallback) ? fallback : "";
}

function readConfigFile(file) {
  const parsed = parseJson(readFileSync(file, "utf8"));
  if (!parsed || typeof parsed !== "object") exitUsage(`check-import-cycles: bad config ${file}`);
  return {
    roots: asStringList(parsed.roots),
    include: asStringList(parsed.include),
    exclude: asStringList(parsed.exclude),
  };
}

function asStringList(value) {
  if (value == null) return null;
  if (!Array.isArray(value) || value.some((item) => typeof item !== "string")) {
    exitUsage("check-import-cycles: config lists must be string arrays");
  }
  return value;
}

function pickList(cli, file, fallback) {
  if (cli.length) return cli;
  if (file && file.length) return file;
  return fallback;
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

export { main, USAGE, EXIT_OK, EXIT_CYCLES };
