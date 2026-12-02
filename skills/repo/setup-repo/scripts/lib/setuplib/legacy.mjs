import fs from "node:fs";
import path from "node:path";
import { CLAUDE_RULES, CLAUDE_SKILLS, OLD_RECORD_PATH, RECORD_PATH, RULES_DIR, SKILLS_DIR } from "./layout.mjs";
import { legacyRegistered } from "./settings_merge.mjs";
import { isDir, isFile, lexists } from "./util.mjs";

export const RENAMED_FEATURES = { "claude-hooks": "agent-hooks" };
export const RENAMED_FILES = {
  "scripts/clean-code/claude-pre-tool-guard.sh": "scripts/clean-code/push-mr-guard.sh",
  "scripts/clean-code/cleancode/hooks.mjs": "scripts/clean-code/cleancode/adapters/claude/hooks.mjs",
  "scripts/clean-code/cleancode/session.mjs": "scripts/clean-code/cleancode/adapters/claude/session.mjs",
};
export const RENAMED_SKILLS = { discover: { now: "scout", from: "skills/understand/discover" } };
export const UPGRADE_NOTICE = "notice: hook scripts, flags, skills and the claude-hooks feature were renamed, and rules, skills and the record moved to .ai/ "
  + "(claude-hooks is now agent-hooks, claude-pre-tool-guard.sh is now push-mr-guard.sh, .claude/rules is now .ai/rules, "
  + "the discover skill (parallel scouts) is now scout); "
  + "re-run bootstrap.sh <target> --upgrade in every repo installed earlier";
const SETTINGS = [".claude/settings.json", ".claude/settings.local.json"];

function isRealDir(file) {
  try {
    return fs.lstatSync(file).isDirectory();
  } catch {
    return false;
  }
}

export function oldRulesDir(root, manifest) {
  const files = manifest && manifest.files ? Object.keys(manifest.files) : [];
  const dir = path.join(root, CLAUDE_RULES);
  return isRealDir(dir) && (files.some((name) => name.startsWith(CLAUDE_RULES + "/")) || isFile(path.join(dir, "clean-code.md")));
}

export function oldSkillLinks(root) {
  const base = path.join(root, CLAUDE_SKILLS);
  if (!isDir(base)) return [];
  return fs.readdirSync(base).sort().filter((name) => {
    const file = path.join(base, name);
    if (!fs.lstatSync(file).isSymbolicLink()) return false;
    const target = fs.readlinkSync(file);
    return path.isAbsolute(target) && path.basename(target) === name && !lexists(path.join(root, SKILLS_DIR, name));
  });
}

export function renamedSkillLinks(root) {
  return Object.entries(RENAMED_SKILLS).filter(([old, { from }]) => {
    const file = path.join(root, SKILLS_DIR, old);
    return lexists(file) && fs.lstatSync(file).isSymbolicLink() && fs.readlinkSync(file).endsWith("/" + from);
  }).map(([old, { now }]) => ({ old, now }));
}

function layoutFindings(root, manifest) {
  const found = [];
  if (isFile(path.join(root, OLD_RECORD_PATH))) found.push(OLD_RECORD_PATH + " is now " + RECORD_PATH);
  if (oldRulesDir(root, manifest)) found.push(CLAUDE_RULES + " is now " + RULES_DIR + " (and a link)");
  const links = oldSkillLinks(root);
  if (links.length) found.push(links.length + " skill links in " + CLAUDE_SKILLS + " point at the clone: they move to " + SKILLS_DIR);
  for (const { old, now } of renamedSkillLinks(root)) found.push("skill " + old + " is now " + now);
  return found;
}

export function legacyFindings(root, manifest) {
  const found = [];
  for (const name of manifest && Array.isArray(manifest.features) ? manifest.features : []) {
    if (name in RENAMED_FEATURES) found.push("record feature " + name + " is now " + RENAMED_FEATURES[name]);
  }
  for (const [old, now] of Object.entries(RENAMED_FILES)) {
    if (isFile(path.join(root, old))) found.push(old + " is now " + now);
  }
  for (const rel of SETTINGS) {
    const commands = legacyRegistered(path.join(root, rel));
    if (commands.length) found.push(rel + " registers " + commands.length + " old hook command" + (commands.length > 1 ? "s" : ""));
  }
  return [...found, ...layoutFindings(root, manifest)];
}
