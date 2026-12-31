#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { exitUsage } from "./exit-usage.mjs";
import { gitRoot } from "./git-root.mjs";
import { parseJson } from "./parse-json.mjs";
import { assessPath } from "./check-coverage_assess.mjs";
import {
  DEFAULT_BRANCHES,
  DEFAULT_LINES,
  buildReport,
} from "./check-coverage_report.mjs";

const EXIT_OK = 0;
const EXIT_FAIL = 1;
const PCT_MAX = 100;
const CONFIG_KEYS = new Set(["lines", "branches", "threshold"]);

const USAGE = `Usage: check-coverage.mjs <paths...> [options]
Coverage gate before simplify/refactor. JS/TS/MJS via node --test coverage; shell and other languages: colocated tests must exist and exercise the file.

Options:
  --threshold <n>    Lines and branches minimum percent (default ${DEFAULT_LINES})
  --lines <n>        Line coverage minimum percent (default ${DEFAULT_LINES})
  --branches <n>     Branch coverage minimum percent (default ${DEFAULT_BRANCHES})
  --config <file>    JSON: lines, branches, and/or threshold
  --json             Machine gap report (targets, uncovered, tests, prompt)
  -h, --help         Show this help

Exit: 0 at or above threshold, 1 below or failing tests, 2 usage.
On fail, stdout still prints the gap report JSON when --json; else a telegraphic prompt block.`;

export function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(EXIT_OK);
  }
  if (args.error || !args.paths.length) exitUsage(USAGE);
  const root = gitRoot() || process.cwd();
  const report = buildReport(collectRows(root, args.paths), loadThresholds(root, args));
  publish(report, args.json);
  process.exit(report.ok ? EXIT_OK : EXIT_FAIL);
}

function collectRows(root, paths) {
  return paths.map((item) => rowForPath(root, resolve(root, item)));
}

function rowForPath(root, abs) {
  if (!existsSync(abs)) {
    return {
      path: abs,
      language: "missing",
      test_files: [],
      lines_pct: 0,
      branches_pct: 0,
      uncovered_lines: [],
      uncovered_branches: [],
      exercised: false,
      error: "path missing",
    };
  }
  return assessPath({ root, absPath: abs });
}

function publish(report, json) {
  if (json) {
    process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
    return;
  }
  process.stdout.write(`${report.prompt}\n`);
  writeFailLines(report);
}

function writeFailLines(report) {
  if (report.ok) return;
  for (const row of report.targets) writeFailRow(row);
}

function writeFailRow(row) {
  if (row.pass) return;
  process.stderr.write(
    `check-coverage: ${row.path} lines=${row.lines_pct}% branches=${row.branches_pct}%\n`,
  );
}

function parseArgs(argv) {
  const args = emptyArgs();
  for (let index = 0; index < argv.length; index += 1) {
    const stepped = applyArg({ args, argv, index });
    if (stepped === "help") return { help: true };
    if (stepped < 0) return { error: true };
    index = stepped;
  }
  if (badNumber(args.threshold) || badNumber(args.lines) || badNumber(args.branches)) {
    return { error: true };
  }
  return args;
}

function emptyArgs() {
  return { paths: [], threshold: null, lines: null, branches: null, config: "", json: false };
}

function applyArg(ctx) {
  const arg = ctx.argv[ctx.index];
  if (arg === "-h" || arg === "--help") return "help";
  if (arg === "--json") {
    ctx.args.json = true;
    return ctx.index;
  }
  if (arg === "--threshold" || arg === "--lines" || arg === "--branches" || arg === "--config") {
    return assignOption({ ...ctx, flag: arg });
  }
  if (arg.startsWith("-")) return -1;
  ctx.args.paths.push(arg);
  return ctx.index;
}

function assignOption(ctx) {
  const value = ctx.argv[ctx.index + 1];
  if (!value || value.startsWith("-")) return -1;
  if (ctx.flag === "--config") ctx.args.config = value;
  else if (ctx.flag === "--threshold") ctx.args.threshold = Number(value);
  else if (ctx.flag === "--lines") ctx.args.lines = Number(value);
  else ctx.args.branches = Number(value);
  return ctx.index + 1;
}

function badNumber(value) {
  return value !== null && (Number.isNaN(value) || value < 0 || value > PCT_MAX);
}

function loadThresholds(root, args) {
  const fromFile = readConfig(root, args.config);
  const base = args.threshold ?? fromFile.threshold ?? DEFAULT_LINES;
  return {
    lines: args.lines ?? fromFile.lines ?? base,
    branches: args.branches ?? fromFile.branches ?? base,
  };
}

function readConfig(root, configPath) {
  const path = configPath ? resolve(root, configPath) : resolve(root, ".ai/coverage.json");
  if (!existsSync(path)) return {};
  const body = parseJson(readFileSync(path, "utf8"), path);
  for (const key of Object.keys(body)) {
    if (!CONFIG_KEYS.has(key)) exitUsage(`Unknown config key: ${key}\n${USAGE}`);
  }
  return body;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv.slice(2));
}
