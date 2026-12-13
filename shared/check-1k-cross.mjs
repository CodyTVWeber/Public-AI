#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) showUsage();
  if (args.error) failUsage();
  requireWorkTree();
  const base = mergeBase(args.base);
  if (!base) {
    process.stderr.write(`check-1k-cross: cannot resolve base: ${args.base}\n`);
    process.exit(EXIT_RESOLVE);
  }
  const spec = { base, limit: lineLimit(), worktree: args.worktree, json: args.json };
  publish(crossings(spec), spec);
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function parseArgs(argv) {
  let base = "";
  let worktree = false;
  let json = false;
  for (const arg of argv) {
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg === "--worktree") worktree = true;
    else if (arg === "--json") json = true;
    else if (arg.startsWith("-")) return { error: true };
    else if (!base) base = arg;
    else return { error: true };
  }
  if (!base) return { error: true };
  return { base, worktree, json };
}

function requireWorkTree() {
  const inside = gitText(["rev-parse", "--is-inside-work-tree"]).trim() === "true";
  if (inside) return;
  process.stderr.write("check-1k-cross: not a git repo\n");
  process.exit(EXIT_RESOLVE);
}

function mergeBase(base) {
  return gitText(["merge-base", base, "HEAD"]).trim();
}

function lineLimit() {
  const raw = process.env.LIMIT;
  if (raw === undefined || raw === "") return DEFAULT_LIMIT;
  if (!/^-?\d+$/.test(raw)) process.exit(EXIT_USAGE);
  return Number(raw);
}

function publish(rows, spec) {
  if (spec.json) process.stdout.write(`${JSON.stringify(rows.map(jsonRow), null, 2)}\n`);
  else printText(rows, spec.limit);
  process.exit(rows.length ? EXIT_CROSSED : EXIT_OK);
}

function jsonRow(row) {
  return { path: row.path, base_lines: row.baseLines, head_lines: row.headLines };
}

function printText(rows, limit) {
  for (const row of rows) {
    process.stdout.write(`${row.path}: ${row.baseLines} -> ${row.headLines} lines (crosses ${limit})\n`);
  }
}

function crossings(spec) {
  const rows = [];
  for (const file of changedPaths(spec)) {
    const row = crossing(file, spec);
    if (row) rows.push(row);
  }
  return rows;
}

function changedPaths(spec) {
  if (!spec.worktree) return diffPaths([spec.base, "HEAD"]);
  return [...diffPaths([spec.base]), ...splitNull(gitText(["ls-files", "--others", "--exclude-standard", "-z"]))];
}

function diffPaths(revs) {
  return splitNull(gitText(["diff", "--name-only", "-z", "--diff-filter=AMR", ...revs, "--"]));
}

function crossing(file, spec) {
  const head = headLines(file, spec);
  const base = head === null ? null : revisionLines(spec.base, file);
  if (head === null || head <= spec.limit || base > spec.limit) return null;
  return { path: file, baseLines: base, headLines: head };
}

function headLines(file, spec) {
  if (ignoredPath(file)) return null;
  if (spec.worktree) return worktreeLines(file);
  return revisionLines("HEAD", file);
}

function ignoredPath(file) {
  if (IGNORE_PARTS.some((part) => file.includes(part))) return true;
  return IGNORE_SUFFIXES.some((suffix) => file.endsWith(suffix));
}

function worktreeLines(file) {
  if (!existsSync(file) || !statSync(file).isFile()) return null;
  return countBufferLines(readFileSync(file));
}

function revisionLines(rev, file) {
  const buf = gitBuffer(["show", `${rev}:${file}`]);
  if (!buf) return 0;
  return countBufferLines(buf);
}

function countBufferLines(buf) {
  if (buf.length === 0) return 0;
  let lines = 0;
  for (let index = 0; index < buf.length; index += 1) if (buf[index] === NEWLINE) lines += 1;
  if (buf[buf.length - 1] !== NEWLINE) lines += 1;
  return lines;
}

function gitText(args) {
  const result = spawnGit(args, "utf8");
  if (result.status !== 0) return "";
  return result.stdout;
}

function gitBuffer(args) {
  const result = spawnGit(args, "buffer");
  if (result.status !== 0) return null;
  return result.stdout;
}

function spawnGit(args, encoding) {
  return spawnSync("git", args, { encoding, maxBuffer: GIT_MAX_BUFFER, stdio: ["ignore", "pipe", "ignore"] });
}

function splitNull(text) {
  if (!text) return [];
  const parts = [];
  for (const part of text.split("\0")) if (part) parts.push(part);
  return parts;
}

const EXIT_OK = 0;
const EXIT_CROSSED = 1;
const EXIT_USAGE = 2;
const EXIT_RESOLVE = 3;
const DEFAULT_LIMIT = 1000;
const NEWLINE = 10;
const GIT_MAX_BUFFER = 32 * 1024 * 1024;
const IGNORE_SUFFIXES = [".lock", "lock.json", "lock.yaml", ".snap", ".min.js", ".min.css", ".d.ts"];
const IGNORE_PARTS = ["/generated/", ".generated."];
const USAGE = `Usage: check-1k-cross.sh <base> [--worktree] [--json] [-h|--help]

Lists files in the diff that cross the 1000-line line: <= 1000 lines at the merge-base with
<base> (0 when new) and > 1000 lines at HEAD. Lock, snapshot, minified and generated files are
ignored.
  --worktree  measure the working-tree file instead of HEAD (uncommitted work)
  --json      print a JSON array of {path, base_lines, head_lines}
Env: LIMIT (default 1000)
Exit: 0 none crossed, 1 at least one crossed, 2 usage, 3 base ref not found`;

main();
