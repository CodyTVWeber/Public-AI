#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { scanUnreachable, scanUnusedSymbols } from "./dead-code_code.mjs";
import { scanDangling } from "./dead-code_dangling.mjs";
import { scanTestOnly } from "./dead-code_test-only.mjs";
import { scanUnusedDeps } from "./dead-code_unused-deps.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const EXIT_OK = 0;
const EXIT_FINDINGS = 1;
const EXIT_USAGE = 2;
const ZOMBIE = "zombie-dep";
const GROUPS = ["unreachable", "unused-symbol", "dangling-ref", "test-only-prod", ZOMBIE];
const USAGE = `Usage: dead-code_scan.sh [--root DIR] [--group ID]
Mechanical scan for the five dead-code buckets (dead-code_buckets.json).
Groups: unreachable, unused-symbol, dangling-ref, test-only-prod, ${ZOMBIE}, all.
Exit: 0 clean, 1 findings, 2 usage`;

const args = parseArgs(process.argv.slice(2));
if (args.help) {
  console.log(USAGE);
  process.exit(EXIT_OK);
}
if (args.error) {
  console.error(USAGE);
  process.exit(EXIT_USAGE);
}

const buckets = loadBuckets();
process.exit(run(args) ? EXIT_FINDINGS : EXIT_OK);

function parseArgs(argv) {
  const out = { root: "", group: "all", help: false, error: false };
  if (argv.includes("-h") || argv.includes("--help")) return { ...out, help: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--root") out.root = argv[++i] || "";
    else if (argv[i] === "--group") out.group = argv[++i] || "";
    else return { ...out, error: true };
    if (!out.root && argv[i - 1] === "--root") return { ...out, error: true };
    if (!out.group && argv[i - 1] === "--group") return { ...out, error: true };
  }
  if (!out.root) out.root = defaultRoot();
  if (out.group !== "all" && !GROUPS.includes(out.group)) out.error = true;
  return out;
}

function defaultRoot() {
  const git = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  return git.status === 0 ? git.stdout.trim() : process.cwd();
}

function loadBuckets() {
  const raw = fs.readFileSync(path.join(HERE, "dead-code_buckets.json"), "utf8");
  return JSON.parse(raw);
}

function run(opts) {
  const tools = buckets.groups[ZOMBIE].tools;
  const jobs = {
    unreachable: () => scanUnreachable(opts.root),
    "unused-symbol": () => scanUnusedSymbols(opts.root),
    "dangling-ref": () => scanDangling(opts.root),
    "test-only-prod": () => scanTestOnly(opts.root),
  };
  jobs[ZOMBIE] = () => scanUnusedDeps(opts.root, tools);
  const ids = opts.group === "all" ? GROUPS : [opts.group];
  let bad = 0;
  for (const id of ids) bad |= jobs[id]();
  return bad;
}
