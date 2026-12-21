import { parseFront } from "./ai-health_frontmatter.mjs";
import { absOf, gitFiles, readText } from "./ai-health_fs.mjs";
import { JACCARD_MIN, MANIFEST_REL, SKILL_FILE } from "./ai-health_const.mjs";

export function overlapReport(root) {
  const skills = skillRows(root);
  const pairs = [];
  for (let i = 0; i < skills.length; i += 1) {
    for (let j = i + 1; j < skills.length; j += 1) {
      const score = jaccard(skills[i].tokens, skills[j].tokens);
      if (score >= JACCARD_MIN) pairs.push({ a: skills[i].name, b: skills[j].name, score });
    }
  }
  return { advisory: true, pairs };
}

export function jaccard(a, b) {
  const left = a instanceof Set ? a : new Set(a);
  const right = b instanceof Set ? b : new Set(b);
  if (!left.size && !right.size) return 0;
  let inter = 0;
  for (const item of left) if (right.has(item)) inter += 1;
  return inter / (left.size + right.size - inter);
}

function skillRows(root) {
  const skip = skipNames(root);
  return gitFiles(root)
    .filter((rel) => rel.endsWith(SKILL_FILE) && !rel.startsWith("."))
    .map((rel) => rowOf(root, rel))
    .filter((row) => row && !skip.has(row.name) && !row.slashOnly);
}

function rowOf(root, rel) {
  const parsed = parseFront(readText(absOf(root, rel)) || "");
  if (!parsed.name || !parsed.description) return null;
  return { name: parsed.name, slashOnly: parsed.slashOnly, tokens: tokensOf(parsed.description) };
}

function tokensOf(text) {
  return new Set(String(text).toLowerCase().split(/[^a-z0-9]+/).filter((word) => word.length > 2));
}

function skipNames(root) {
  const names = new Set();
  try {
    const manifest = JSON.parse(readText(absOf(root, MANIFEST_REL)) || "{}");
    for (const name of manifest.aliases || []) names.add(name);
    for (const name of manifest.slashOnly || []) names.add(name);
  } catch {
    return names;
  }
  return names;
}
