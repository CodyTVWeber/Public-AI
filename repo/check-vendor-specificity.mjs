#!/usr/bin/env node
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { formatHit, loadConfig, scanRoot } from "./check-vendor-specificity_scan.mjs";

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    process.stdout.write(`${USAGE}\n`);
    process.exit(0);
  }
  if (args.error) failUsage();
  const root = args.root || gitRoot();
  if (!root) {
    process.stderr.write("check-vendor-specificity: not a git repo\n");
    process.exit(3);
  }
  const config = readConfig(root, args.config);
  const hits = scanRoot({ root, config, mode: args.mode });
  for (const hit of hits) process.stderr.write(`${formatHit(hit)}\n`);
  process.exit(hits.length ? 1 : 0);
}

function readConfig(root, rel) {
  try {
    return loadConfig(root, rel);
  } catch (err) {
    process.stderr.write(`check-vendor-specificity: ${err.message}\n`);
    process.exit(3);
  }
}

function parseArgs(argv) {
  let state = { root: "", config: "repo/vendor-patterns.json", mode: { kind: "all" } };
  for (let index = 0; index < argv.length; index += 1) {
    const step = takeArg(argv, index);
    if (step.error) return { error: true };
    if (step.help) return { help: true };
    state = applyArg(state, step);
    index = step.next;
  }
  return state;
}

function applyArg(state, step) {
  if (step.root !== undefined) return { ...state, root: step.root };
  if (step.config !== undefined) return { ...state, config: step.config };
  if (step.mode !== undefined) return { ...state, mode: step.mode };
  return state;
}

function takeArg(argv, index) {
  const arg = argv[index];
  if (arg === "-h" || arg === "--help") return { help: true, next: index };
  if (arg === "--all") return { mode: { kind: "all" }, next: index };
  if (arg === "--staged") return { mode: { kind: "staged" }, next: index };
  if (arg === "--root" || arg === "--config" || arg === "--range") {
    return takeValueArg(argv, index, arg);
  }
  return { error: true };
}

function takeValueArg(argv, index, arg) {
  const value = argv[index + 1];
  if (!value || value.startsWith("-")) return { error: true };
  if (arg === "--root") return { root: value, next: index + 1 };
  if (arg === "--config") return { config: value, next: index + 1 };
  return { mode: { kind: "range", range: value }, next: index + 1 };
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(2);
}

function gitRoot() {
  const here = dirname(fileURLToPath(import.meta.url));
  const fallback = join(here, "..");
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    cwd: fallback,
    encoding: "utf8",
  });
  if (result.status !== 0) return "";
  return result.stdout.trim();
}

const USAGE = `Usage: check-vendor-specificity.sh [--all | --staged | --range REV] [--root DIR] [--config FILE]
Fails when tracked text matches vendor-patterns.json outside allowlisted paths or inline markers.
  --all       every tracked file (default; CI)
  --staged    staged paths only (pre-commit)
  --range REV files changed in REV (pre-push / CI range)
Config path is excluded. Inline: vendor-allow: <rule-id> — <reason>
Exit: 0 clean, 1 hits, 2 usage, 3 bad input`;

main(process.argv.slice(2));
