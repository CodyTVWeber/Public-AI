import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { basename, dirname, join } from "node:path";

export function skillNames(root) {
  return skillFiles(root).map((file) => skillName(file));
}

export function manifestPairs(manifest) {
  const pairs = [];
  for (const className of CLASSES) pairs.push(...namesIn(manifest, className));
  return pairs;
}

export function classOf(pairs) {
  const map = new Map();
  for (const pair of [...pairs].sort(byNameThenClass)) {
    if (!map.has(pair.name)) map.set(pair.name, pair.className);
  }
  return map;
}

export function duplicateMessages(label, names) {
  return repeated(names).map((name) => `duplicate ${label}: ${name}`);
}

export function onlyMessages(spec) {
  return onlyLeft(spec.left, spec.right).filter(Boolean).map((name) => `${spec.label}: ${name}`);
}

function skillFiles(root) {
  return skillTrees(root).flatMap((tree) => collectSkills(tree));
}

function skillTrees(root) {
  const trees = [];
  const skills = join(root, "skills");
  if (directoryAt(skills)) trees.push(skills);
  for (const domain of DOMAINS) {
    const dir = join(root, domain);
    if (directoryAt(dir)) trees.push(dir);
  }
  return trees;
}

function collectSkills(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...collectSkills(full));
    else if (skillEntry(entry)) found.push(full);
  }
  return found;
}

function skillEntry(entry) {
  return entry.name === "SKILL.md" && (entry.isFile() || entry.isSymbolicLink());
}

function skillName(file) {
  return frontMatterName(readSkill(file)) || basename(dirname(file));
}

function readSkill(file) {
  if (!existsSync(file) || !statSync(file).isFile()) return "";
  return readFileSync(file, "utf8");
}

function frontMatterName(text) {
  let depth = 0;
  for (const line of text.split("\n")) {
    if (line === "---") {
      depth += 1;
      continue;
    }
    const found = depth === 1 ? nameField(line) : null;
    if (found !== null) return found;
  }
  return "";
}

function nameField(line) {
  const match = line.match(NAME_LINE);
  if (!match) return null;
  return stripName(match[1]);
}

function stripName(text) {
  const unquoted = text.replaceAll("\"", "").replaceAll("'", "");
  return unquoted.replaceAll(" ", "");
}

function namesIn(manifest, className) {
  const values = manifest[className];
  if (!Array.isArray(values)) return [];
  return values.filter((name) => typeof name === "string" && name !== "").map((name) => ({ className, name }));
}

function byNameThenClass(left, right) {
  if (left.name !== right.name) return left.name < right.name ? -1 : 1;
  if (left.className === right.className) return 0;
  return left.className < right.className ? -1 : 1;
}

function repeated(names) {
  const sorted = [...names].sort();
  const found = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const name = sorted[index];
    if (name && name === sorted[index - 1] && found.at(-1) !== name) found.push(name);
  }
  return found;
}

function onlyLeft(left, right) {
  let cursor = { a: [...left].sort(), b: [...right].sort(), i: 0, j: 0, out: [] };
  while (cursor.i < cursor.a.length) cursor = advanceLeft(cursor);
  return cursor.out;
}

function advanceLeft(cursor) {
  const left = cursor.a[cursor.i];
  const right = cursor.b[cursor.j];
  if (cursor.j >= cursor.b.length || left < right) return taken(cursor, left);
  if (left > right) return { ...cursor, j: cursor.j + 1 };
  return { ...cursor, i: cursor.i + 1, j: cursor.j + 1 };
}

function taken(cursor, left) {
  return { ...cursor, i: cursor.i + 1, out: [...cursor.out, left] };
}

function directoryAt(file) {
  return existsSync(file) && statSync(file).isDirectory();
}

const NAME_LINE = /^name:[ \t\v\f\r]+(.*)$/;
const CLASSES = ["core", "support", "aliases", "design", "experimental", "other"];
const DOMAINS = [
  "development", "repo", "understand", "writing", "life", "engineering", "experimental", "start-here",
];

export function minTiersOf(root) {
  return new Map(skillFiles(root).map((file) => [skillName(file), minTierOf(readSkill(file))]));
}

function minTierOf(text) {
  let depth = 0;
  for (const line of text.split("\n")) {
    if (line === "---") {
      depth += 1;
      if (depth >= 2) break;
      continue;
    }
    if (depth === 1 && line.startsWith("min-tier:")) return line.slice("min-tier:".length).trim();
  }
  return "";
}
