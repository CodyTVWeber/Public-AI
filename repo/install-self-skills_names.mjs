import fs from "node:fs";
import path from "node:path";
import { findSkills } from "./setup-repo/scripts/lib/setuplib/skills_sets.mjs";

export function skillsOf(root) {
  const byName = new Map();
  const nameConflicts = [];
  for (const [dirName, dir] of findSkills(root)) noteSkill({ byName, nameConflicts, dir, dirName });
  return { byName, nameConflicts };
}

function noteSkill(job) {
  const name = skillName(job.dir, job.dirName);
  if (!NAME_PATTERN.test(name) || job.byName.has(name)) job.nameConflicts.push(name);
  else job.byName.set(name, job.dir);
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

const SKILL_FILE = "SKILL.md";
const NAME_MARK = "name:";
const FENCE = "---";
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
