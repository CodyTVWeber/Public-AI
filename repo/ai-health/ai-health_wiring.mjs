import {
  absOf, exists, isDir, isFile, isLink, joinPath, listDir, readText, relOf, resolveLink,
} from "./ai-health_fs.mjs";
import { hasGuardrails, redirectsToAgents, validSkillFront } from "./ai-health_frontmatter.mjs";
import { MANIFEST_REL, REDIRECT_FILES, SKILL_FILE, SKILL_ROOTS, WIRED_REL } from "./ai-health_const.mjs";

export function checkWiring(root) {
  const findings = [
    ...skillLinkFindings(root),
    ...entryFindings(root),
    ...redirectFindings(root),
    ...wiredFindings(root),
    ...manifestFindings(root),
  ];
  return { findings, hard: findings.filter((row) => row.hard) };
}

function skillLinkFindings(root) {
  const findings = [];
  for (const rel of SKILL_ROOTS) findings.push(...linksInRoot(root, rel));
  return findings;
}

function linksInRoot(root, skillRoot) {
  const dir = absOf(root, skillRoot);
  if (!isDir(dir)) return [];
  return listDir(dir).flatMap((entry) => oneSkillLink({ root, skillRoot, name: entry.name }));
}

function oneSkillLink(job) {
  const link = joinPath(job.root, job.skillRoot, job.name);
  const skill = skillFileOf(link);
  if (!skill) return [hard(relOf(job.root, link), "skill link missing SKILL.md")];
  const front = validSkillFront(readText(skill));
  if (!front.ok) return [hard(relOf(job.root, skill), front.why)];
  return [];
}

function skillFileOf(link) {
  const direct = joinPath(link, SKILL_FILE);
  if (isFile(direct) || isLink(direct)) {
    const resolved = resolveLink(direct) || direct;
    if (isFile(resolved)) return resolved;
  }
  const resolvedDir = resolveLink(link);
  if (!resolvedDir) return "";
  const nested = joinPath(resolvedDir, SKILL_FILE);
  return isFile(nested) ? nested : "";
}

function entryFindings(root) {
  const agents = absOf(root, AGENTS);
  if (!exists(agents)) return [hard(AGENTS, "AGENTS.md missing")];
  if (isLink(agents)) return [];
  const text = readText(agents) || "";
  if (hasGuardrails(text)) return [];
  if (isPackSource(root) && text.length > 0) return [];
  return [hard(AGENTS, "need link or guardrails block")];
}

function isPackSource(root) {
  return exists(absOf(root, "CATALOG.md")) && exists(absOf(root, MANIFEST_REL));
}

function redirectFindings(root) {
  return REDIRECT_FILES.flatMap((name) => redirectOne(root, name));
}

function redirectOne(root, name) {
  const path = absOf(root, name);
  if (!exists(path)) return [];
  if (redirectsToAgents(readText(path) || "")) return [];
  return [hard(name, `${name} does not redirect to AGENTS.md`)];
}

function wiredFindings(root) {
  const path = absOf(root, WIRED_REL);
  if (!exists(path)) return [];
  return wiredLines(path).filter((rel) => !exists(absOf(root, rel))).map((rel) => hard(rel, "wired path missing"));
}

function wiredLines(path) {
  return (readText(path) || "").split("\n").map((line) => line.trim()).filter(Boolean);
}

function manifestFindings(root) {
  const path = absOf(root, MANIFEST_REL);
  if (!exists(path)) return [];
  if (parseOk(readText(path) || "")) return [];
  return [hard(MANIFEST_REL, "manifest JSON invalid")];
}

function parseOk(text) {
  try {
    JSON.parse(text);
    return true;
  } catch {
    return false;
  }
}

function hard(path, detail) {
  return { hard: true, kind: KIND, path, detail };
}

const AGENTS = "AGENTS.md";
const KIND = "wiring";
