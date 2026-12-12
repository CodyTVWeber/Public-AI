import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { copyTree } from "./fs-util.mjs";
const AI_SETUP = "AI-setup";
const SKILLS = "skills";
const ASSETS = "assets";
const PRIVACY_MD = "PRIVACY.md";

const PACK_ROOT_SKIP = new Set([
  "docs",
  "site",
  "packages",
  "test-consumer",
  AI_SETUP,
  SKILLS,
  "rules",
  "shared",
  "scripts",
  "adapters",
  "node_modules",
]);

const SKIP_DIRS = new Set(["node_modules", ASSETS, "references", "scripts", "experimental"]);
const SKILL_FILE = "SKILL.md";

export function projectMissingPath(spec) {
  if (spec.rel === SKILLS) projectSkills(spec.from, join(spec.to, SKILLS));
  else if (spec.rel === "rules") projectRules(spec.from, join(spec.to, "rules"));
  else if (spec.rel === AI_SETUP) copyIfExists(join(spec.from, "repo", "ai-setup"), join(spec.to, AI_SETUP));
  else if (spec.rel === PRIVACY_MD) copyIfExists(join(spec.from, "repo", PRIVACY_MD), join(spec.to, PRIVACY_MD));
}

function copyIfExists(src, dest) {
  if (!existsSync(src)) return;
  mkdirSync(join(dest, ".."), { recursive: true });
  copyTree(src, dest);
}

function projectSkills(from, dest) {
  mkdirSync(dest, { recursive: true });
  const found = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      const child = join(dir, entry.name);
      if (hasSkillFile(child) && !found.has(entry.name)) found.set(entry.name, child);
      walk(child);
    }
  };
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || PACK_ROOT_SKIP.has(entry.name)) continue;
    walk(join(from, entry.name));
  }
  for (const [name, skillDir] of found) copyTree(skillDir, join(dest, name));
}

function projectRules(from, dest) {
  const image = join(from, "repo", "setup-repo", ASSETS, "rules");
  if (existsSync(image)) {
    copyTree(image, dest);
    return;
  }
  const legacy = join(from, SKILLS, "repo", "setup-repo", ASSETS, "rules");
  if (existsSync(legacy)) {
    copyTree(legacy, dest);
    return;
  }
  mkdirSync(dest, { recursive: true });
  const shared = join(from, "shared");
  if (!existsSync(shared)) return;
  for (const entry of readdirSync(shared, { withFileTypes: true })) {
    const src = join(shared, entry.name);
    if (entry.isFile() && entry.name.endsWith(".md")) copyTree(src, join(dest, entry.name));
    if (entry.isDirectory()) copyTree(src, join(dest, entry.name));
  }
}

function hasSkillFile(dir) {
  return readdirSync(dir).includes(SKILL_FILE);
}