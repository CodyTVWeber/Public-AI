#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { exitUsage } from "./exit-usage.mjs";

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return showUsage();
  if (args.error) exitUsage(USAGE);
  if (args.command === "snapshot") return writeSnapshot(args);
  return compare(args);
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function parseArgs(argv) {
  const state = { allow: 0, json: false, advisory: false, rest: [] };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--json") state.json = true;
    else if (arg === "--advisory") state.advisory = true;
    else if (arg === "--allow") state.allow = Number(argv[++index]);
    else if (arg.startsWith("-")) return { error: true };
    else state.rest.push(arg);
  }
  return shapeArgs(state);
}

function shapeArgs(state) {
  const [command, anchor, ...paths] = state.rest;
  const known = command === "snapshot" || command === "check";
  if (!known || !anchor || paths.length === 0 || !Number.isInteger(state.allow)) return { error: true };
  return {
    command, anchor, paths, allow: state.allow, json: state.json, advisory: state.advisory,
  };
}

function writeSnapshot(args) {
  writeFileSync(args.anchor, `${JSON.stringify(currentCounts(args.paths), null, 2)}\n`);
  process.exit(EXIT_OK);
}

function compare(args) {
  const base = baseCounts(args);
  const head = currentCounts(args.paths);
  const rows = growthRows(base, head);
  const net = rows.reduce((sum, row) => sum + row.delta, 0);
  publish({ rows, net, allow: args.allow, json: args.json, advisory: args.advisory });
}

function baseCounts(args) {
  if (existsSync(args.anchor) && statSync(args.anchor).isFile()) return JSON.parse(readFileSync(args.anchor, "utf8"));
  return revisionCounts(args);
}

function revisionCounts(args) {
  if (!git(["rev-parse", "--verify", `${args.anchor}^{commit}`]).ok) failResolve(args.anchor);
  const counts = {};
  for (const path of revisionPaths(args)) counts[path] = countWords(git(["show", `${args.anchor}:./${path}`]).out);
  return counts;
}

function revisionPaths(args) {
  const listed = git(["ls-tree", "-r", "--name-only", "-z", args.anchor, "--", ...args.paths]).out;
  return listed.split("\0").filter(Boolean);
}

function failResolve(anchor) {
  process.stderr.write(`growth-check: base is neither a snapshot file nor a git ref: ${anchor}\n`);
  process.exit(EXIT_RESOLVE);
}

function currentCounts(paths) {
  const counts = {};
  for (const path of paths) for (const file of withoutIgnored(walk(path))) addCount(counts, file);
  return counts;
}

function withoutIgnored(files) {
  if (files.length === 0) return files;
  const result = spawnSync("git", ["check-ignore", "-z", "--stdin"], { encoding: "utf8", input: files.join("\0"), maxBuffer: GIT_MAX_BUFFER, stdio: ["pipe", "pipe", "ignore"] });
  if (result.status !== 0 && result.status !== 1) return files;
  const ignored = new Set(result.stdout.split("\0").filter(Boolean));
  return files.filter((file) => !ignored.has(file));
}

function addCount(counts, file) {
  const buf = readFileSync(file);
  if (buf.includes(0)) return;
  counts[file] = countWords(buf.toString("utf8"));
}

function walk(path) {
  if (!existsSync(path)) return [];
  if (statSync(path).isFile()) return [path];
  const files = [];
  for (const name of readdirSync(path)) {
    if (!SKIP_DIRS.includes(name)) files.push(...walk(join(path, name)));
  }
  return files;
}

function countWords(text) {
  const words = text.split(/\s+/).filter(Boolean);
  return words.length;
}

function growthRows(base, head) {
  const rows = [];
  for (const path of new Set([...Object.keys(base), ...Object.keys(head)])) {
    const before = base[path] ?? 0;
    const after = head[path] ?? 0;
    if (before !== after) rows.push({ path, before, after, delta: after - before });
  }
  return rows.sort((left, right) => right.delta - left.delta);
}

function publish(report) {
  const over = report.net > report.allow;
  if (report.json) process.stdout.write(`${JSON.stringify({ ...report, over }, null, 2)}\n`);
  else printText(report, over);
  if (over && report.advisory) {
    process.stderr.write(`WARN growth: net ${signed(report.net)} words over allow ${report.allow}\n`);
    process.exit(EXIT_OK);
  }
  process.exit(over ? EXIT_GREW : EXIT_OK);
}

function printText(report, over) {
  for (const row of report.rows) process.stdout.write(`${signed(row.delta)}\t${row.before} -> ${row.after}\t${row.path}\n`);
  const verdict = over ? `GREW (allow ${report.allow})` : "ok";
  process.stdout.write(`net ${signed(report.net)} words: ${verdict}\n`);
}

function signed(number) {
  return number > 0 ? `+${number}` : String(number);
}

function git(args) {
  const result = spawnSync("git", args, { encoding: "utf8", maxBuffer: GIT_MAX_BUFFER, stdio: ["ignore", "pipe", "ignore"] });
  return { ok: result.status === 0, out: result.stdout ?? "" };
}

const EXIT_OK = 0;
const EXIT_GREW = 1;
const EXIT_RESOLVE = 3;
const GIT_MAX_BUFFER = 64 * 1024 * 1024;
const SKIP_DIRS = [".git", "node_modules", ".agents", ".cursor", ".public-ai"];
const USAGE = `Usage: growth-check.sh snapshot <out.json> <path>...
       growth-check.sh check <base> <path>... [--allow N] [--json] [--advisory] [-h|--help]

Net word growth of the text files under <path>... vs a baseline; exit 1 when net > allow (default 0).
  snapshot  write {path: words} to <out.json> before a fold, rewrite, or "add findings" step
  check     <base> is a snapshot file or a git ref; prints per-file delta and the net
  --allow N tolerated net growth; a bigger one needs a stated reason in the report
  --advisory  when over allow, print WARN and exit 0 (weekly sweep lane)
Paths are relative to the cwd. Pass source paths only. Binary files, .git, node_modules,
.agents, .cursor, .public-ai, and gitignored files (build outputs) are skipped.
Exit: 0 within allow (or advisory over), 1 grew, 2 usage, 3 base not a snapshot file or git ref`;

main();
