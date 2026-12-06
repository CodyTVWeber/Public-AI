#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { findSkills } from "./setup-repo/scripts/lib/setuplib/skills_sets.mjs";
import { print, printErr, runMain } from "./setup-repo/scripts/lib/setuplib/util.mjs";

const SKILL_FILE = "SKILL.md";
const NAME_MARK = "name:";
const FENCE = "---";
const CREATE = "create";
const REPLACE = "replace";
const REMOVE = "remove";
const SAME = "same";
const CONFLICT = "conflict";
const LINK_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills"];
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
const USAGE = `Usage: install-self-skills.mjs [--root DIR] [--check]

Link each skill in this pack into the directories agents scan.
  .agents/skills/<name>    Agent Skills standard and Agents Window
  .claude/skills/<name>    Claude Code, also read by Grok Build
  .cursor/skills/<name>    Cursor project skills, including cloud agents
The link target is the authored skill folder, relative.
--check exits 1 when a link would change and writes nothing.
Exit: 0 ok, 1 drift or conflict, 2 usage`;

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
  const report = buildReport(opts.root);
  if (!opts.check) writeReport(report);
  print(JSON.stringify(shape(opts, report)));
  return exitCode(opts, report);
}

function parseArgs(argv) {
  const opts = { root: defaultRoot(), check: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--check") opts.check = true;
    else if (arg === "--root") opts.root = argv[++i] ?? "";
    else return null;
  }
  if (!opts.root) return null;
  opts.root = fs.realpathSync(opts.root);
  return opts;
}

function defaultRoot() {
  const here = path.dirname(fileURLToPath(import.meta.url));
  return fs.realpathSync(path.join(here, ".."));
}

function buildReport(root) {
  const skills = skillsOf(root);
  const actions = LINK_ROOTS.flatMap((rel) => rootActions(root, { rel, byName: skills.byName }));
  return { actions, nameConflicts: skills.nameConflicts };
}

function skillsOf(root) {
  const byName = new Map();
  const nameConflicts = [];
  for (const [dirName, dir] of findSkills(root)) {
    const name = skillName(dir, dirName);
    if (!NAME_PATTERN.test(name) || byName.has(name)) nameConflicts.push(name);
    else byName.set(name, dir);
  }
  return { byName, nameConflicts };
}

function skillName(dir, fallback) {
  for (const line of frontMatter(fs.readFileSync(path.join(dir, SKILL_FILE), "utf8"))) {
    if (!line.startsWith(NAME_MARK)) continue;
    const name = line.slice(NAME_MARK.length).trim().replace(/["']/g, "");
    return name || fallback;
  }
  return fallback;
}

function frontMatter(text) {
  const lines = text.split("\n");
  if (lines[0] !== FENCE) return [];
  const body = [];
  for (const line of lines.slice(1)) {
    if (line === FENCE) return body;
    body.push(line);
  }
  return [];
}

function rootActions(root, job) {
  const dir = path.join(root, job.rel);
  const wanted = new Map();
  for (const [name, skillDir] of job.byName) wanted.set(name, linkTarget(dir, skillDir));
  return [...presentActions(dir, wanted), ...missingActions(dir, wanted)];
}

function linkTarget(linkDir, skillDir) {
  return path.relative(linkDir, skillDir).split(path.sep).join("/");
}

function presentActions(dir, wanted) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir).map((name) => actionFor(path.join(dir, name), wanted.get(name)));
}

function actionFor(dest, target) {
  if (target === undefined) return { dest, kind: isLink(dest) ? REMOVE : CONFLICT };
  if (!isLink(dest)) return { dest, kind: CONFLICT, target };
  const kind = fs.readlinkSync(dest) === target ? SAME : REPLACE;
  return { dest, kind, target };
}

function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function missingActions(dir, wanted) {
  const actions = [];
  for (const [name, target] of wanted) {
    const dest = path.join(dir, name);
    if (!lexists(dest)) actions.push({ dest, kind: CREATE, target });
  }
  return actions;
}

function lexists(file) {
  try {
    fs.lstatSync(file);
    return true;
  } catch {
    return false;
  }
}

function writeReport(report) {
  for (const action of report.actions) apply(action);
}

function apply(action) {
  if (action.kind === REMOVE) {
    fs.unlinkSync(action.dest);
    return;
  }
  if (action.kind !== CREATE && action.kind !== REPLACE) return;
  fs.mkdirSync(path.dirname(action.dest), { recursive: true });
  if (action.kind === REPLACE) fs.unlinkSync(action.dest);
  fs.symlinkSync(action.target, action.dest);
}

function shape(opts, report) {
  return {
    check: opts.check,
    ...counts(report),
    nameConflicts: report.nameConflicts,
    conflicts: conflictPaths(report),
  };
}

function exitCode(opts, report) {
  const tally = counts(report);
  if (tally.conflict > 0 || report.nameConflicts.length > 0) return 1;
  if (opts.check && (tally.create > 0 || tally.replace > 0 || tally.remove > 0)) return 1;
  return 0;
}

function counts(report) {
  const tally = { create: 0, replace: 0, remove: 0, same: 0, conflict: 0 };
  for (const action of report.actions) tally[action.kind] += 1;
  return tally;
}

function conflictPaths(report) {
  return report.actions.filter((action) => action.kind === CONFLICT).map((action) => action.dest);
}

runMain(import.meta.url, main);
