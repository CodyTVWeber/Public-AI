import { cpSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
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

export function projectMissingPath(from, to, rel) {
  if (rel === SKILLS) projectSkills(from, join(to, SKILLS));
  else if (rel === "rules") projectRules(from, join(to, "rules"));
  else if (rel === AI_SETUP) copyIfExists(join(from, "repo", "ai-setup"), join(to, AI_SETUP));
  else if (rel === PRIVACY_MD) copyIfExists(join(from, "repo", PRIVACY_MD), join(to, PRIVACY_MD));
}

function copyIfExists(src, dest) {
  if (!existsSync(src)) return;
  mkdirSync(join(dest, ".."), { recursive: true });
  cpSync(src, dest, { recursive: true });
}

function projectSkills(from, dest) {
  mkdirSync(dest, { recursive: true });
  const found = new Map();
  const walk = (dir) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      const child = join(dir, entry.name);
      if (existsSync(join(child, SKILL_FILE))) {
        if (!found.has(entry.name)) found.set(entry.name, child);
      } else walk(child);
    }
  };
  for (const entry of readdirSync(from, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || PACK_ROOT_SKIP.has(entry.name)) continue;
    walk(join(from, entry.name));
  }
  for (const [name, skillDir] of found) cpSync(skillDir, join(dest, name), { recursive: true });
}

function projectRules(from, dest) {
  const image = join(from, "repo", "setup-repo", ASSETS, "rules");
  if (existsSync(image)) {
    cpSync(image, dest, { recursive: true });
    return;
  }
  const legacy = join(from, SKILLS, "repo", "setup-repo", ASSETS, "rules");
  if (existsSync(legacy)) {
    cpSync(legacy, dest, { recursive: true });
    return;
  }
  mkdirSync(dest, { recursive: true });
  const shared = join(from, "shared");
  if (!existsSync(shared)) return;
  for (const entry of readdirSync(shared, { withFileTypes: true })) {
    const src = join(shared, entry.name);
    if (entry.isFile() && entry.name.endsWith(".md")) cpSync(src, join(dest, entry.name));
    if (entry.isDirectory()) cpSync(src, join(dest, entry.name), { recursive: true });
  }
}