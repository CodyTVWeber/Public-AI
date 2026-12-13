#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function main() {
  const arg = process.argv[2];
  if (arg === "-h" || arg === "--help") showUsage();
  if (!arg) failUsage();
  const other = resolveOther(arg);
  const found = duplicates(other, indexBlobs(packRoot()));
  process.stdout.write(`${JSON.stringify({ duplicates: found })}\n`);
  process.exit(found.length ? EXIT_FOUND : EXIT_OK);
}

function showUsage() {
  process.stdout.write(`${USAGE}\n`);
  process.exit(EXIT_OK);
}

function failUsage() {
  process.stderr.write(`${USAGE}\n`);
  process.exit(EXIT_USAGE);
}

function resolveOther(arg) {
  if (!isGitDir(arg)) {
    process.stderr.write(`check-duplicates: ${arg} is not a git repo\n`);
    process.exit(EXIT_USAGE);
  }
  return resolve(arg);
}

function isGitDir(dir) {
  const git = join(dir, ".git");
  return existsSync(git) && statSync(git).isDirectory();
}

function packRoot() {
  return resolve(dirname(fileURLToPath(import.meta.url)), "..");
}

function duplicates(other, index) {
  const installed = installedSet(other);
  const found = [];
  for (const rel of splitNull(gitText(["ls-files", "-z"], other))) {
    const row = duplicateOf({ other, rel, installed, index });
    if (row) found.push(row);
  }
  return found;
}

function installedSet(other) {
  const record = firstFile([
    join(other, ".ai/guardrails.json"),
    join(other, ".claude/ai-guardrails.json"),
  ]);
  if (!record) return new Set();
  const files = JSON.parse(readFileSync(record, "utf8")).files ?? {};
  return new Set(Object.keys(files));
}

function firstFile(paths) {
  for (const file of paths) if (existsSync(file) && statSync(file).isFile()) return file;
  return "";
}

function indexBlobs(root) {
  const index = new Map();
  for (const line of splitNull(gitText(["ls-files", "-s", "-z"], root))) {
    const row = indexRow(line);
    if (!row) continue;
    const paths = index.get(row.sha) ?? [];
    paths.push(row.path);
    index.set(row.sha, paths);
  }
  return index;
}

function indexRow(line) {
  const tab = line.indexOf("\t");
  if (tab < 0) return null;
  const sha = line.slice(0, tab).split(" ")[1];
  if (!sha) return null;
  return { sha, path: line.slice(tab + 1) };
}

function duplicateOf(spec) {
  const rel = spec.rel;
  const matches = contentMatches(spec, rel);
  if (!matches) return null;
  return { path: rel, matches };
}

function contentMatches(spec, rel) {
  const skip = !contentFile(spec.other, rel) || basename(rel) === "LICENSE" || spec.installed.has(rel);
  if (skip) return null;
  const matches = spec.index.get(blobSha(spec.other, rel));
  if (!matches || matches.length === 0) return null;
  return [...matches];
}

function contentFile(other, rel) {
  const file = join(other, rel);
  if (!existsSync(file)) return false;
  const info = statSync(file);
  return info.isFile() && info.size > 0;
}

function blobSha(other, rel) {
  return gitText(["hash-object", "--", rel], other).trim();
}

function gitText(args, cwd) {
  const result = spawnSync("git", args, { cwd, encoding: "utf8", maxBuffer: GIT_MAX_BUFFER });
  if (result.status !== 0) return "";
  return result.stdout;
}

function splitNull(text) {
  if (!text) return [];
  const parts = [];
  for (const part of text.split("\0")) if (part) parts.push(part);
  return parts;
}

const EXIT_OK = 0;
const EXIT_FOUND = 1;
const EXIT_USAGE = 2;
const GIT_MAX_BUFFER = 32 * 1024 * 1024;
const USAGE = `Usage: check-duplicates.sh <other-repo>
Lists tracked, non-empty files in <other-repo> that are byte-identical to a tracked file of this repo
and absent from the install record (<other-repo>/.ai/guardrails.json, or the old .claude/ai-guardrails.json; \`.files\` keys).
Such files are hand-copied duplicates: install them through setup-repo or delete them. LICENSE is allowed.
Stdout: JSON {duplicates:[{path,matches}]}   Exit: 0 none, 1 duplicates, 2 usage`;

main();
