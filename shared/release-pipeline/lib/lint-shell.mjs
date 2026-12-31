import { readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { spawnSync } from "node:child_process";
import { runArgv } from "./run-bash.mjs";

export function lintShell(root, args) {
  const { includeUntracked, paths } = parseLintArgs(args);
  const files = paths.length ? paths : listShell(root, includeUntracked);
  const syntax = files.flatMap((file) => bashSyntax(root, file));
  if (syntax.length) return { ok: false, errors: syntax };
  const scanned = files.flatMap((file) => shellcheckFile(root, file));
  return { ok: scanned.length === 0, errors: scanned };
}

export function formatLint(report) {
  if (report.ok) return "lint-shell ok\n";
  return `${report.errors.join("\n")}\n`;
}

function parseLintArgs(args) {
  const paths = [];
  let includeUntracked = false;
  for (const arg of args) {
    if (arg === "--include-untracked") includeUntracked = true;
    else paths.push(arg);
  }
  return { includeUntracked, paths };
}

function bashSyntax(root, file) {
  const ran = runArgv(root, ["bash", "-n", file]);
  if (ran.status === 0) return [];
  return [`${file}: ${(ran.stderr || "bash syntax failed").trim()}`];
}

function shellcheckFile(root, file) {
  const ran = runArgv(root, ["shellcheck", "-x", file]);
  if (ran.error && ran.error.code === "ENOENT") return [];
  if (ran.status === 0) return [];
  return [`${file}: ${(ran.stdout || ran.stderr || "shellcheck failed").trim()}`];
}

function listShell(root, includeUntracked) {
  if (includeUntracked) return walkShell(root);
  const tracked = trackedShell(root);
  if (tracked !== null) return tracked;
  return walkShell(root);
}

function trackedShell(root) {
  const ran = spawnSync("git", ["-C", root, "ls-files", "-z", "--", "*.sh"], {
    encoding: "utf8",
  });
  if (ran.status !== 0) return null;
  return splitNull(ran.stdout);
}

function splitNull(text) {
  if (!text) return [];
  return text.split("\0").filter(Boolean);
}

function walkShell(root) {
  return walk(root, root).filter((file) => file.endsWith(".sh"));
}

function walk(root, dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    if (SKIP.has(name)) continue;
    const full = join(dir, name);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(root, full));
    else out.push(relative(root, full));
  }
  return out;
}

const SKIP = new Set([".git", "node_modules", ".public-ai"]);
