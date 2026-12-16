#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runInstall } from "./install-self-skills_plan.mjs";
import { print, printErr, runMain } from "./setup-repo/scripts/lib/setuplib/util.mjs";

function main(argv) {
  if (argv.includes("-h") || argv.includes("--help")) {
    print(USAGE);
    return 0;
  }
  const opts = parseArgs(argv);
  if (opts === null) {
    printErr(USAGE);
    return 2;
  }
  return install(opts);
}

function install(opts) {
  try {
    const result = runInstall(opts);
    print(JSON.stringify(result.body));
    return result.code;
  } catch (err) {
    printErr(err.message);
    return 2;
  }
}

function parseArgs(argv) {
  const parsed = readArgs(argv);
  if (!parsed) return null;
  return bindArgs(parsed);
}

function readArgs(argv) {
  let root = "";
  let check = false;
  let home = "";
  for (let i = 0; i < argv.length; i++) {
    const taken = take(argv, i);
    if (!taken) return null;
    if (taken.key === "check") check = true;
    else if (taken.key === "root") root = taken.value;
    else home = taken.value;
    i = taken.next;
  }
  return { root, check, home };
}

function take(argv, i) {
  const arg = argv[i];
  if (arg === "--check") return { key: "check", next: i };
  if (arg !== "--root" && arg !== "--home") return null;
  const value = argv[i + 1];
  if (!value || value.startsWith("--")) return null;
  const key = arg === "--root" ? "root" : "home";
  return { key, value, next: i + 1 };
}

function bindArgs(parsed) {
  const root = realDir(parsed.root || defaultRoot());
  if (!root) return null;
  return { root, check: parsed.check, home: homePath(parsed.home) };
}

function homePath(dir) {
  if (!dir) return "";
  const abs = path.resolve(dir);
  return realDir(abs) || abs;
}

function realDir(dir) {
  try {
    return fs.realpathSync(dir);
  } catch (err) {
    return missingDir(err);
  }
}

function missingDir(_err) {
  return "";
}

function defaultRoot() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return path.join(here, "..");
}

const USAGE = `Usage: install-self-skills.mjs [--root DIR] [--home DIR] [--check]

Link each skill in this pack into the directories agents scan.
  .agents/skills/<name>    Agent Skills standard and Agents Window
  .claude/skills/<name>    Claude Code, also read by Grok Build
  .cursor/skills/<name>    Cursor project skills, including cloud agents
The link target is the authored skill folder, relative.
--home DIR links skills under that directory (.agents, .claude, .cursor, .grok)
and installs repo/ai-setup rules there: .claude/rules/public-ai.md and .gemini/AGENTS.md
are generated files, .gemini/GEMINI.md is a link. A user .claude/CLAUDE.md is never touched.
Home entries not from this pack are reported kept and left alone.
--check exits 1 when a link would change and writes nothing.
Exit: 0 ok, 1 drift or conflict, 2 usage`;

runMain(import.meta.url, main);
