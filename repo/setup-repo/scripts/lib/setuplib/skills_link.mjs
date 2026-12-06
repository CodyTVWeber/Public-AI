import fs from "node:fs";
import path from "node:path";
import { CLAUDE_SKILLS, SKILLS_DIR } from "./layout.mjs";
import { blockEntries, blockNeeded, writeBlock } from "./exclude.mjs";
import { SKILL_DIR } from "./sources.mjs";
import { SKILL_FILE, SOURCE_HINT, findSkills, skillNames, sourceDir, validSet } from "./skills_sets.mjs";
import { lexists, print, printErr, realpath, runMain } from "./util.mjs";
const CREATE = "create";
const CONFLICT = "conflict";
const REPLACE = "replace";

const EXCLUDE_TAG = "skills";
const NO_SOURCE_EXIT = 3;
const USAGE = `Usage: link-skills.sh <target> [--skills-from PATH] [--skills SET] [--no-claude-link] [--upgrade] [--force] [--dry-run]

Symlinks skills from a Public-AI clone into <target>/.ai/skills/<name> (absolute-path links) and, for Claude Code,
<target>/.claude/skills/<name> -> ../../.ai/skills/<name>. Adds one .git/info/exclude entry per link, so the links
stay local and uncommitted while the team's own skills in .claude/skills stay visible. Entries for removed links
are dropped on the next run.
  --skills-from PATH  clone to link from (default: $PUBLIC_AI_DIR; no other default)
  --skills SET        core (default: write-plan, align, implement, review, watch, plan-implement-review-watch, apirvwdm, plus support skills plan-implement-review, verify-change, ticket, deploy, monitor, review-*),
                      core+aliases (core plus the other one-line aliases, apirw, atpirw and code-review), assistant (personal assistant bundle:
                      writing and life skills; bootstrap's rules feature installs its rules), all (every skill dir with a SKILL.md, found at any depth under skills/), none,
                      or a comma list of skill names
  --no-claude-link    skip the .claude/skills links
  --upgrade           replace an old .claude/skills link that points straight at the clone (pre-.ai layout)
  --force             replace a link that points elsewhere (a real directory is never replaced)
  --dry-run           report only
Missing names and directories without a SKILL.md are skipped with a warning.
Stdout: JSON {source, links:[{name, status}], warnings[]}; status: create, same, replace, conflict, skipped; claude (status of the .claude link): create, same, replace, legacy, conflict.
Exit: 0 ok, 2 usage, 3 no source clone or not a git repo`;

function isLink(file) {
  try {
    return fs.lstatSync(file).isSymbolicLink();
  } catch {
    return false;
  }
}

function linkState(dest, target, force) {
  if (!lexists(dest)) return CREATE;
  if (!isLink(dest)) return CONFLICT;
  if (fs.readlinkSync(dest) === target) return "same";
  return force ? REPLACE : CONFLICT;
}

function claudeTarget(name) {
  return "../../" + SKILLS_DIR + "/" + name;
}

function claudeState(job, options) {
  const { dest, name, src } = job;
  if (!lexists(dest)) return CREATE;
  if (!isLink(dest)) return CONFLICT;
  const current = fs.readlinkSync(dest);
  if (current === claudeTarget(name)) return "same";
  if (current === src) return options.upgrade || options.force ? REPLACE : "legacy";
  return options.force ? REPLACE : CONFLICT;
}

export function planLinks(places, names, options) {
  const [root, source] = places;
  const links = [];
  const warnings = [];
  const available = findSkills(source);
  for (const name of names) {
    const src = available.get(name);
    if (!src) {
      warnings.push("skipped " + name + ": no " + SKILL_FILE + " under " + path.join(source, "skills"));
      links.push({ name, status: "skipped" });
      continue;
    }
    const dest = path.join(root, SKILLS_DIR, name);
    const claudeDest = path.join(root, CLAUDE_SKILLS, name);
    const claude = options.claude ? claudeState({ dest: claudeDest, name, src }, options) : null;
    const replaceable = options.force || (options.renamed || []).includes(name);
    links.push({ name, status: linkState(dest, src, replaceable), src, dest, claude, claudeDest });
  }
  return [links, warnings];
}

function placeLink(dest, target) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (isLink(dest)) fs.unlinkSync(dest);
  fs.symlinkSync(target, dest);
}

const WRITES = [CREATE, REPLACE];
const OWNED = [CREATE, "same", REPLACE];

function excludeEntries(root, links) {
  const wanted = links.flatMap((link) => [
    OWNED.includes(link.status) ? SKILLS_DIR + "/" + link.name : null,
    OWNED.includes(link.claude) ? CLAUDE_SKILLS + "/" + link.name : null,
  ]).filter(Boolean);
  const previous = blockEntries(root, EXCLUDE_TAG).filter((line) => line.startsWith(SKILLS_DIR + "/") || line.startsWith(CLAUDE_SKILLS + "/"));
  const kept = previous.filter((line) => lexists(path.join(root, line)));
  return [...new Set([...wanted, ...kept])].sort();
}

export function excludeNeeded(root, links) {
  return blockNeeded(root, EXCLUDE_TAG, excludeEntries(root, links));
}

export function applyLinks(root, links) {
  for (const link of links) {
    if (WRITES.includes(link.status)) placeLink(link.dest, link.src);
    if (WRITES.includes(link.claude)) placeLink(link.claudeDest, claudeTarget(link.name));
  }
  writeBlock(root, EXCLUDE_TAG, excludeEntries(root, links));
}

function parseArgs(argv) {
  const opts = { target: null, from: null, set: "core", force: false, dry: false, claude: true, upgrade: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--skills-from") opts.from = argv[++i] ?? null;
    else if (arg === "--skills") opts.set = argv[++i] ?? null;
    else if (arg === "--force") opts.force = true;
    else if (arg === "--no-claude-link") opts.claude = false;
    else if (arg === "--upgrade") opts.upgrade = true;
    else if (arg === "--dry-run") opts.dry = true;
    else if (arg.startsWith("-")) return null;
    else opts.target = arg;
  }
  return opts.target && opts.set && validSet(opts.set) ? opts : null;
}

export function main(argv) {
  if (argv.includes("-h") || argv.includes("--help")) {
    print(USAGE);
    return 0;
  }
  const opts = parseArgs(argv);
  if (opts === null) {
    printErr(USAGE);
    return 2;
  }
  const source = sourceDir(opts.from);
  const root = realpath(opts.target);
  if (source === null || !fs.existsSync(path.join(root, ".git"))) {
    printErr("link-skills: no Public-AI clone (" + SOURCE_HINT + ") or target is not a git repo");
    return NO_SOURCE_EXIT;
  }
  const [links, warnings] = planLinks([root, source], skillNames(SKILL_DIR, source, opts.set), opts);
  if (!opts.dry) applyLinks(root, links);
  const shown = links.map(({ name, status, claude }) => (claude ? { name, status, claude } : { name, status }));
  print(JSON.stringify({ source, links: shown, warnings }));
  for (const warning of warnings) printErr("link-skills: " + warning);
  return 0;
}

runMain(import.meta.url, main);
