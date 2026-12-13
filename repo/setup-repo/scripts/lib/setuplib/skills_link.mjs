import fs from "node:fs";
import path from "node:path";
import { SKILLS_DIR, VENDOR_SKILL_DIRS, vendorSkillKey, vendorSkillTarget } from "./layout.mjs";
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

Symlinks skills from a Public-AI clone into <target>/.ai/skills/<name> (absolute-path links) and into
<target>/.agents/skills/<name>, <target>/.cursor/skills/<name>, and (unless --no-claude-link)
<target>/.claude/skills/<name> -> ../../.ai/skills/<name>. Adds one .git/info/exclude entry per link, so the links
stay local and uncommitted while the team's own skills in those skill dirs stay visible. Entries for removed links
are dropped on the next run.
  --skills-from PATH  clone to link from (default: $PUBLIC_AI_DIR; no other default)
  --skills SET        core (default: write-plan, align, implement, review, watch, plan-implement-review-watch, apirvwdm, plus support skills plan-implement-review, verify-change, request, deploy, monitor, review-*),
                      core+aliases (core plus the other one-line aliases, apirw, rapirw and code-review), assistant (personal assistant bundle:
                      writing and life skills; bootstrap's rules feature installs its rules), all (every skill dir with a SKILL.md, found at any depth under skills/), none,
                      or a comma list of skill names
  --no-claude-link    skip the .claude/skills links; .agents/skills and .cursor/skills still link
  --upgrade           replace a vendor skill link that points straight at the clone (pre-.ai layout)
  --force             replace a link that points elsewhere (a real directory is never replaced)
  --dry-run           report only
Missing names and directories without a SKILL.md are skipped with a warning.
Stdout: JSON {source, links:[{name, status, agents, claude, cursor}], warnings[]}; status: create, same, replace, conflict, skipped; vendor fields: create, same, replace, legacy, conflict.
Exit: 0 ok, 2 usage, 3 no source clone or not a git repo`;

const WRITES = [CREATE, REPLACE];
const OWNED = [CREATE, "same", REPLACE];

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

function vendorEnabled(options, key) {
  if (key === "claude") return options.claude !== false;
  return options[key] !== false;
}

function vendorState(job, options) {
  if (!lexists(job.dest)) return CREATE;
  if (!isLink(job.dest)) return CONFLICT;
  const current = fs.readlinkSync(job.dest);
  if (current === vendorSkillTarget(job.name)) return "same";
  if (current === job.src) return options.upgrade || options.force ? REPLACE : "legacy";
  return options.force ? REPLACE : CONFLICT;
}

function vendorFields(job) {
  const fields = {};
  for (const dir of VENDOR_SKILL_DIRS) {
    const key = vendorSkillKey(dir);
    if (!vendorEnabled(job.options, key)) {
      fields[key] = null;
      continue;
    }
    const dest = path.join(job.root, dir, job.name);
    fields[key] = vendorState({ dest, name: job.name, src: job.src }, job.options);
    fields[key + "Dest"] = dest;
  }
  return fields;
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
    const replaceable = options.force || (options.renamed || []).includes(name);
    links.push({
      name, src, dest,
      status: linkState(dest, src, replaceable),
      ...vendorFields({ root, name, src, options }),
    });
  }
  return [links, warnings];
}

function placeLink(dest, target) {
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (isLink(dest)) fs.unlinkSync(dest);
  fs.symlinkSync(target, dest);
}

function skillExcludeLine(dir, name) {
  return dir + "/" + name;
}

function isSkillExclude(line) {
  return [SKILLS_DIR, ...VENDOR_SKILL_DIRS].some((dir) => line.startsWith(dir + "/"));
}

function ownedExclude(link) {
  const rows = OWNED.includes(link.status) ? [skillExcludeLine(SKILLS_DIR, link.name)] : [];
  for (const dir of VENDOR_SKILL_DIRS) {
    const key = vendorSkillKey(dir);
    if (OWNED.includes(link[key])) rows.push(skillExcludeLine(dir, link.name));
  }
  return rows;
}

function excludeEntries(root, links) {
  const wanted = links.flatMap(ownedExclude);
  const previous = blockEntries(root, EXCLUDE_TAG).filter(isSkillExclude);
  const kept = previous.filter((line) => lexists(path.join(root, line)));
  return [...new Set([...wanted, ...kept])].sort();
}

export function excludeNeeded(root, links) {
  return blockNeeded(root, EXCLUDE_TAG, excludeEntries(root, links));
}

function applyVendorLink(link) {
  for (const dir of VENDOR_SKILL_DIRS) {
    const key = vendorSkillKey(dir);
    if (WRITES.includes(link[key])) placeLink(link[key + "Dest"], vendorSkillTarget(link.name));
  }
}

export function applyLinks(root, links) {
  for (const link of links) {
    if (WRITES.includes(link.status)) placeLink(link.dest, link.src);
    applyVendorLink(link);
  }
  writeBlock(root, EXCLUDE_TAG, excludeEntries(root, links));
}

function parseArgs(argv) {
  const opts = { target: null, from: null, set: "core", force: false, dry: false, claude: true, agents: true, cursor: true, upgrade: false };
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

function shownLink(link) {
  const row = { name: link.name, status: link.status };
  for (const dir of VENDOR_SKILL_DIRS) {
    const key = vendorSkillKey(dir);
    if (link[key]) row[key] = link[key];
  }
  return row;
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
  print(JSON.stringify({ source, links: links.map(shownLink), warnings }));
  for (const warning of warnings) printErr("link-skills: " + warning);
  return 0;
}

runMain(import.meta.url, main);
