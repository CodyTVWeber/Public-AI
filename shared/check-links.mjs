#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

function main() {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) showUsage();
  if (args.error) failUsage();
  const root = args.root || gitRoot();
  if (!root) failUsage();
  process.exit(reportBroken(root));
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
  let root = "";
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "-h" || arg === "--help") return { help: true };
    if (arg !== "--root") return { error: true };
    const value = argv[index + 1];
    if (!value) return { error: true };
    root = value;
    index += 1;
  }
  return { root };
}

function gitRoot() {
  const result = spawnSync("git", ["rev-parse", "--show-toplevel"], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  if (result.status !== 0) return "";
  return result.stdout.trim();
}

function reportBroken(root) {
  let bad = false;
  for (const file of markdownFiles(root)) bad = reportFile(root, file) || bad;
  return bad ? EXIT_BROKEN : EXIT_OK;
}

function markdownFiles(root) {
  const files = [];
  for (const tree of scanRoots(root)) files.push(...walkMarkdown(tree));
  files.sort();
  return files;
}

function scanRoots(root) {
  const trees = [];
  const shared = join(root, "shared");
  if (isDir(shared)) trees.push(shared);
  for (const domain of DOMAINS) {
    const dir = join(root, domain);
    if (isDir(dir)) trees.push(dir);
  }
  return trees;
}

function isDir(file) {
  return existsSync(file) && statSync(file).isDirectory();
}

function walkMarkdown(dir) {
  const files = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) files.push(...nestedMarkdown(full));
    else if (entry.isFile() && entry.name.endsWith(".md")) files.push(full);
  }
  return files;
}

function nestedMarkdown(full) {
  if (full.endsWith("/setup-repo/assets") || full.includes("/setup-repo/assets/")) return [];
  return walkMarkdown(full);
}

function reportFile(root, file) {
  let bad = false;
  for (const target of brokenTargets(file)) {
    process.stderr.write(`check-links: ${displayPath(root, file)} -> ${target}\n`);
    bad = true;
  }
  return bad;
}

function displayPath(root, file) {
  const prefix = root.endsWith("/") ? root : `${root}/`;
  return file.startsWith(prefix) ? file.slice(prefix.length) : file;
}

function brokenTargets(file) {
  const targets = [];
  let fenced = false;
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const next = fenceState(line, fenced);
    fenced = next.fenced;
    if (next.skip) continue;
    for (const target of linksIn(stripCode(line))) if (missing(file, target)) targets.push(target);
  }
  return targets;
}

function fenceState(line, fenced) {
  if (FENCE.test(line)) return { fenced: !fenced, skip: true };
  return { fenced, skip: fenced };
}

function stripCode(line) {
  return line.replace(new RegExp(INLINE_CODE.source, "g"), "");
}

function linksIn(line) {
  const targets = [];
  for (const match of line.matchAll(new RegExp(LINK.source, "g"))) targets.push(match[0].slice(2, -1));
  return targets;
}

function missing(file, target) {
  const path = target.split("#")[0];
  if (!path || skippedTarget(path)) return false;
  return !existsSync(join(dirname(file), path));
}

function skippedTarget(path) {
  const web = path.startsWith("http://") || path.startsWith("https://") || path.startsWith("mailto:");
  if (web) return true;
  return path.includes("<") || path.includes("{") || path.includes("$") || path.includes("*") || path.includes("YYYY");
}

const EXIT_OK = 0;
const EXIT_BROKEN = 1;
const EXIT_USAGE = 2;
const FENCE = /^\s*```/;
const INLINE_CODE = /`[^`]*`/g;
const LINK = /\]\([^) ]+\)/g;
const DOMAINS = [
  "development", "repo", "understand", "writing", "life", "engineering", "experimental", "start-here",
];
const USAGE = `Usage: check-links.sh [--root DIR]
Skips setup-repo/assets (templates for other repos).
Fails when a relative markdown link under scanned trees does not resolve.
Skips fenced code, http(s)/mailto/#anchor targets, and targets with placeholders (<>, {}, $, *, YYYY).
Exit: 0 ok, 1 broken link, 2 usage`;

main();
