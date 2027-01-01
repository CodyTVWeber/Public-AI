#!/usr/bin/env node
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { loadRestrictions, NAME_RE, RESTRICTION_DIR } from "./restriction-load.mjs";

const USAGE = "Usage: check-restrictions.mjs [base-ref] [-h|--help]";

if (process.argv.includes("-h") || process.argv.includes("--help")) {
  console.log(USAGE);
  process.exit(0);
}

const extra = process.argv.slice(2).filter((arg) => arg.startsWith("-"));
if (extra.length) {
  console.error(USAGE);
  process.exit(2);
}

const root = gitRoot();
if (!root) {
  console.error("check-restrictions: not a git repo");
  process.exit(3);
}

const base = resolveBase(root, process.argv[2] || "");
if (!base) {
  console.error("check-restrictions: no base ref found");
  process.exit(3);
}

const findings = collectFindings(root, base);
if (findings.length) {
  for (const line of findings) console.error(line);
  process.stdout.write(JSON.stringify({ ok: false, findings }) + "\n");
  process.exit(1);
}
process.stdout.write(JSON.stringify({ ok: true, findings: [] }) + "\n");

function collectFindings(rootDir, baseRef) {
  const findings = [];
  const current = listCurrent(rootDir);
  const previous = listBase(rootDir, baseRef);
  for (const name of previous) {
    if (!current.includes(name)) findings.push("delete of restriction file " + name);
    else if (baseText({ rootDir, baseRef, name }) !== readCurrent(rootDir, name)) {
      findings.push("edit of restriction file " + name);
    }
  }
  for (const name of current) {
    if (!NAME_RE.test(name)) findings.push("restriction name must be YYYY-MM-DD-slug.yml: " + name);
  }
  for (const item of loadRestrictions(rootDir)) {
    for (const err of item.errors) findings.push(item.name + ": " + err);
  }
  return findings;
}

function listCurrent(rootDir) {
  const dir = path.join(rootDir, RESTRICTION_DIR);
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((name) => !name.startsWith(".")).sort();
}

function listBase(rootDir, baseRef) {
  const out = spawnSync("git", ["-C", rootDir, "ls-tree", "-r", "--name-only", baseRef, "--", RESTRICTION_DIR], { encoding: "utf8" });
  if (out.status !== 0) return [];
  return baseNames(out.stdout);
}

function baseNames(text) {
  const lines = text.split("\n").filter(Boolean);
  return lines.map((rel) => path.basename(rel)).sort();
}

function baseText(input) {
  const spec = input.baseRef + ":" + RESTRICTION_DIR + "/" + input.name;
  const out = spawnSync("git", ["-C", input.rootDir, "show", spec], { encoding: "utf8" });
  return out.status === 0 ? out.stdout : "";
}

function readCurrent(rootDir, name) {
  return readFileSync(path.join(rootDir, RESTRICTION_DIR, name), "utf8");
}

function gitRoot() {
  const out = spawnSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" });
  return out.status === 0 ? out.stdout.trim() : "";
}

function resolveBase(rootDir, given) {
  if (given) return gitOk(rootDir, given) ? given : "";
  for (const ref of ["origin/main", "origin/master", "main", "master"]) {
    if (gitOk(rootDir, ref)) return mergeBase(rootDir, ref);
  }
  return "";
}

function mergeBase(rootDir, ref) {
  const out = spawnSync("git", ["-C", rootDir, "merge-base", ref, "HEAD"], { encoding: "utf8" });
  return out.status === 0 ? out.stdout.trim() : "";
}

function gitOk(rootDir, ref) {
  return spawnSync("git", ["-C", rootDir, "rev-parse", "--verify", "--quiet", ref], { encoding: "utf8" }).status === 0;
}
