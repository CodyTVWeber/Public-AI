#!/usr/bin/env node
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { gitRoot } from "./git-root.mjs";
import { isAppRepo } from "./check-run-modes_detect.mjs";
import { loadStackPaths } from "./stack-paths.mjs";
import { matchGlob } from "./list-source-files.mjs";
import { scanFile } from "./check-design-tokens_scan.mjs";

const DEFAULT_GLOBS = [
  "**/design-system/**",
  "**/design-system*.{css,scss,sass,less,ts,tsx,js,jsx}",
  "**/tokens/**",
  "**/theme/**",
  "**/.ai/ui/**",
];
const SCAN_EXT = /\.(css|scss|sass|less|styl|tsx|jsx|ts|js|mjs|cjs|vue|svelte|html)$/i;
const SKIP = /(^|\/)(node_modules|\.git|\.public-ai|dist|build|coverage)(\/|$)/;
const CONFIG = ".ai/design-system.json";

function main(argv) {
  const args = parseArgs(argv);
  if (args.help) {
    printHelp();
    process.exit(0);
  }
  if (args.error) {
    printHelp(true);
    process.exit(2);
  }
  const root = args.root || gitRoot() || process.cwd();
  runCheck(root);
}

function runCheck(root) {
  if (!isAppRepo(root) || isExempt(root)) process.exit(0);
  const findings = collectFindings(root, allowedGlobs(root));
  if (findings.length === 0) process.exit(0);
  for (const line of findings) console.error(`check-design-tokens: ${line}`);
  process.exit(1);
}

function collectFindings(root, allowed) {
  const findings = [];
  for (const rel of listUiFiles(root)) {
    if (isAllowed(rel, allowed)) continue;
    findings.push(...scanFile(rel, readFileSync(join(root, rel), "utf8")));
  }
  return findings;
}

function parseArgs(argv) {
  let root = null;
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "-h" || token === "--help") return { help: true };
    if (token.startsWith("-") && token !== "--root") return { error: true };
    if (token !== "--root") return { error: true };
    const value = argv[++i];
    if (!value || value.startsWith("-")) return { error: true };
    root = value;
  }
  return { root };
}

function printHelp(toErr = false) {
  const text = `Usage: check-design-tokens.sh [--root DIR]

App repos: flag raw hex/rgb/hsl colors outside configured design-system
paths (development/shared/ui/ui.md). Inline styles are allowed when values
use tokens. Libraries and pure CLIs are exempt. Exit: 0 clean, 1 findings,
2 usage
`;
  (toErr ? console.error : console.log)(text);
}

function isExempt(root) {
  const raw = readJson(join(root, CONFIG));
  return Boolean(raw && raw.exempt);
}

function allowedGlobs(root) {
  const fromFile = configPaths(root);
  if (fromFile) return fromFile;
  const listed = loadStackPaths(root).designSystemPathGlobs;
  if (Array.isArray(listed) && listed.length > 0) return listed.map(String);
  return [...DEFAULT_GLOBS];
}

function configPaths(root) {
  const raw = readJson(join(root, CONFIG));
  if (!raw || !Array.isArray(raw.paths) || raw.paths.length === 0) return null;
  return raw.paths.map(String);
}

function readJson(path) {
  if (!existsSync(path)) return null;
  return parseJsonFile(path);
}

function parseJsonFile(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch {
    return null;
  }
}

function isAllowed(rel, globs) {
  return globs.some((pattern) => matchGlob(rel, pattern));
}

function listUiFiles(root) {
  return gitLines(["ls-files"], root).filter((rel) => SCAN_EXT.test(rel) && !SKIP.test(rel));
}

function gitLines(args, root) {
  const run = spawnSync("git", args, { cwd: root, encoding: "utf8" });
  if (run.status !== 0) return [];
  return run.stdout.split("\n").filter(Boolean);
}

main(process.argv.slice(2));
