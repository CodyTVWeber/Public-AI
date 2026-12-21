import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

export function catalogMessages(spec) {
  const text = readFileSync(spec.catalog, "utf8");
  const extras = extraMessages(text, new Set(spec.names));
  const hits = hitCounts(text, spec.classes);
  return [...extras, ...rowMessages({ names: spec.names, classes: spec.classes, hits })];
}

export function bundleMessages(spec) {
  const messages = [];
  for (const [bundle, value] of Object.entries(spec.manifest.bundles ?? {})) {
    messages.push(...issuesForBundle(spec.root, { bundle, value: value ?? {}, skills: spec.skills }));
  }
  return messages;
}

function extraMessages(text, skills) {
  const messages = [];
  for (const line of text.split("\n")) {
    const name = unknownRow(line, skills);
    if (name) messages.push(`catalog names an unknown skill: ${name}`);
  }
  return messages;
}

function unknownRow(line, skills) {
  const match = line.match(ROW_NAME);
  if (!match || skills.has(match[1])) return "";
  return match[1];
}

function hitCounts(text, classes) {
  const hits = new Map();
  for (const line of text.split("\n")) fillHits(hits, { line, classes });
  return hits;
}

function fillHits(hits, spec) {
  for (const [name, className] of spec.classes) {
    if (!spec.line.includes(rowNeedle(name, className))) continue;
    hits.set(name, (hits.get(name) ?? 0) + 1);
  }
}

function rowNeedle(name, className) {
  return `| \`${name}\` | ${className} |`;
}

function rowMessages(spec) {
  const messages = [];
  for (const name of [...new Set(spec.names)].sort()) {
    const count = spec.hits.get(name) ?? 0;
    if (count === 1) continue;
    messages.push(`catalog row for ${name} (${spec.classes.get(name) ?? ""}): found ${count}`);
  }
  return messages;
}

function issuesForBundle(root, spec) {
  const messages = [];
  if (spec.skills.has(spec.bundle)) messages.push(`bundle shares a skill name: ${spec.bundle}`);
  messages.push(...missingSkills(spec));
  messages.push(...missingRules(root, spec));
  return messages;
}

function missingSkills(spec) {
  const messages = [];
  for (const name of arrayOf(spec.value.skills)) {
    if (!spec.skills.has(name)) messages.push(`bundle ${spec.bundle} names an unknown skill: ${name}`);
  }
  return messages;
}

function missingRules(root, spec) {
  const messages = [];
  for (const name of arrayOf(spec.value.rules)) {
    if (!ruleExists(root, name)) messages.push(`bundle ${spec.bundle} names a missing rule: ${name}`);
  }
  return messages;
}

function arrayOf(value) {
  return Array.isArray(value) ? value.map((item) => String(item)) : [];
}

function ruleExists(root, name) {
  const shared = join(root, "shared", name);
  const copied = join(root, "repo/setup-repo/assets/rules", name);
  return regularFile(shared) || regularFile(copied);
}

function regularFile(file) {
  return existsSync(file) && statSync(file).isFile();
}

const ROW_NAME = /^\| `([a-z0-9-]+)`/;

export function tierMessages(spec) {
  const messages = [];
  for (const line of readFileSync(spec.catalog, "utf8").split("\n")) {
    const match = line.match(ROW_TIER);
    if (!match || !spec.tiers.has(match[1])) continue;
    const [, name, cell] = match;
    const want = normalTier(spec.tiers.get(name)) || "-";
    if (normalTier(cell) === want) continue;
    messages.push(`min-tier mismatch for ${name}: catalog "${cell.trim()}", SKILL.md "${spec.tiers.get(name) || "-"}"`);
  }
  return messages;
}

function normalTier(text) {
  return text.replaceAll("\"", "").replaceAll("'", "").replaceAll(" ", "");
}

const ROW_TIER = /^\| `([a-z0-9-]+)` \| [a-z]+ \| ([^|]*) \|/;
