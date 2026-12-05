import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { isDir, isFile, realpath } from "./util.mjs";

const MANIFEST_RELATIVE = ["assets", "skills-manifest.json"];
export const SKILL_FILE = "SKILL.md";
const SET_NAMES = ["core", "core+aliases", "all", "none"];
const NAME_PATTERN = /^[a-z0-9][a-z0-9-]*$/;
export const SOURCE_HINT = "set PUBLIC_AI_DIR to a Public-AI clone or pass --skills-from PATH";

const PACK_ROOT_SKIP = new Set([
  "docs",
  "site",
  "packages",
  "test-consumer",
  "AI-setup",
  "skills",
  "rules",
  "shared",
  "scripts",
  "adapters",
  "node_modules",
]);

const SKIP_DIRS = new Set(["node_modules", "assets", "references", "scripts", "experimental"]);

export function validSet(value) {
  return SET_NAMES.includes(value) || value.split(",").every((name) => NAME_PATTERN.test(name));
}

function expandUser(file) {
  if (file === "~") return os.homedir();
  return file.startsWith("~/") ? path.join(os.homedir(), file.slice(2)) : file;
}

function hasSetupRepo(root) {
  return (
    isDir(path.join(root, "repo", "setup-repo")) || isDir(path.join(root, "skills", "repo", "setup-repo"))
  );
}

export function sourceDir(explicit) {
  const candidate = explicit || process.env.PUBLIC_AI_DIR;
  if (!candidate) return null;
  const expanded = expandUser(candidate);
  if (hasSetupRepo(expanded)) return realpath(expanded);
  if (isDir(path.join(expanded, "skills"))) return realpath(expanded);
  return null;
}

function readManifest(skillDir) {
  return JSON.parse(fs.readFileSync(path.join(skillDir, ...MANIFEST_RELATIVE), "utf8"));
}

export function findSkills(source) {
  const found = new Map();
  const walk = (dir) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory() || SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
      const child = path.join(dir, entry.name);
      if (isFile(path.join(child, SKILL_FILE))) {
        if (!found.has(entry.name)) found.set(entry.name, child);
      } else walk(child);
    }
  };
  const skillsRoot = path.join(source, "skills");
  if (isDir(skillsRoot)) walk(skillsRoot);
  for (const entry of fs.readdirSync(source, { withFileTypes: true })) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || PACK_ROOT_SKIP.has(entry.name)) continue;
    walk(path.join(source, entry.name));
  }
  return found;
}

function everySkill(source) {
  return [...findSkills(source).keys()].sort();
}

export function skillNames(skillDir, source, nameSet) {
  if (nameSet === "none") return [];
  if (nameSet === "all") return everySkill(source);
  if (SET_NAMES.includes(nameSet)) {
    const manifest = readManifest(skillDir);
    const extra = nameSet === "core+aliases" ? manifest.aliases : [];
    return [...manifest.core, ...manifest.support, ...extra];
  }
  const bundle = bundleOf(skillDir, nameSet);
  if (bundle) return [...bundle.skills];
  return nameSet.split(",").filter(Boolean);
}

export function bundleOf(skillDir, nameSet) {
  const bundles = readManifest(skillDir).bundles || {};
  return Object.hasOwn(bundles, nameSet) ? bundles[nameSet] : null;
}