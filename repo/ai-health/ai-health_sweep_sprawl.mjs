import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { gitFiles } from "./ai-health_fs.mjs";
import { SKILL_FILE, SKILL_ROOTS } from "./ai-health_const.mjs";

export function sprawlReport(root) {
  const files = gitFiles(root);
  return {
    dirs: dirCounts(root, files),
    skills: countSkills(files),
    references: countByName(files, /\/references\//),
    scripts: countByName(files, /\/scripts\//) + countExt(files, /\.(sh|mjs)$/),
    eager: eagerBytes(root),
  };
}

function dirCounts(root, files) {
  const tops = topDirs(root);
  const map = {};
  for (const name of tops) {
    const owned = files.filter((rel) => rel === name || rel.startsWith(`${name}/`));
    map[name] = { files: owned.length, words: wordCount(root, owned) };
  }
  return map;
}

function topDirs(root) {
  const entries = readdirSync(root, { withFileTypes: true });
  const dirs = entries.filter((row) => row.isDirectory() && !row.name.startsWith("."));
  return dirs.map((row) => row.name).sort();
}

function wordCount(root, rels) {
  let words = 0;
  for (const rel of rels) words += fileWords(join(root, rel));
  return words;
}

function fileWords(path) {
  try {
    if (!statSync(path).isFile()) return 0;
    const text = readFileSync(path, "utf8");
    if (text.includes("\0")) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  } catch {
    return 0;
  }
}

function countSkills(files) {
  return files.filter((rel) => SKILL_ROOTS.some((root) => rel.startsWith(`${root}/`) && rel.endsWith(`/${SKILL_FILE}`))).length;
}

function countByName(files, re) {
  return files.filter((rel) => re.test(rel)).length;
}

function countExt(files, re) {
  return files.filter((rel) => re.test(rel)).length;
}

function eagerBytes(root) {
  try {
    const budget = JSON.parse(readFileSync(join(root, "shared/eager-budget.json"), "utf8"));
    return { budget };
  } catch {
    return { budget: null };
  }
}
