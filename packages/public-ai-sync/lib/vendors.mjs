import { posix } from "node:path";

export const DEFAULT_NEUTRAL_DIR = ".ai";
export const DEFAULT_VENDORS = [
  { name: "claude", entry: "CLAUDE.md", dir: ".claude", neutralLink: true, what: "Claude Code redirect and hooks" },
  { name: "gemini", entry: "GEMINI.md", what: "Gemini redirect" },
];
export const CORE_PATHS = ["AGENTS.md", "skills", "shared", "repo", "understand"];
export const SKILL_LINK_ROOTS = [".agents/skills", ".claude/skills", ".cursor/skills"];
export const POINTER_BODY = "@AGENTS.md\n";
const HEAD_PATHS = ["rules", "skills", "AI-setup", "AGENTS.md", "shared", "repo", "understand"];
const TAIL_PATHS = [".func-size", ".mr-size", "scripts"];

export function resolveVendors(extra) {
  const byName = new Map(DEFAULT_VENDORS.map((row) => [row.name, row]));
  for (const row of extra.map(cleanRow).filter(Boolean)) {
    byName.set(row.name, { ...byName.get(row.name), ...row });
  }
  return [...byName.values()];
}

export function parseVendorRows(value) {
  const parsed = isText(value) ? parseJson(value) : value;
  return Array.isArray(parsed) ? parsed : [];
}

export function defaultPathsFor(vendors, neutralDir) {
  const extras = vendorPathRels(vendors);
  const all = [...HEAD_PATHS, ...extras, "PRIVACY.md", neutralDir, ...TAIL_PATHS];
  return uniqueKeep(all);
}

export function corePathsFor(vendors) {
  return uniqueKeep([...CORE_PATHS, ...vendorPathRels(vendors)]);
}

export function isSkillLinkRel(rel) {
  const normalized = slashRel(rel);
  return SKILL_LINK_ROOTS.some((root) => normalized === root || normalized.startsWith(`${root}/`));
}

export function mergeTopsFor(vendors, neutralDir) {
  const all = ["scripts", neutralDir, ...vendors.map((row) => row.dir)];
  return [...new Set(all.filter(Boolean))];
}

export function neutralLinkDirs(vendors, neutralDir) {
  return vendors
    .filter((row) => row.neutralLink && row.dir && row.dir !== neutralDir)
    .map((row) => row.dir);
}

function vendorPathRels(vendors) {
  return vendors.flatMap((row) => [row.entry, row.dir]);
}

function uniqueKeep(items) {
  return [...new Set(items.filter(Boolean))];
}

function slashRel(rel) {
  return String(rel).replaceAll("\\", "/");
}

function cleanRow(row) {
  if (!row || typeof row !== "object" || !isText(row.name) || !row.name.trim()) {
    return null;
  }
  const out = { name: row.name.trim() };
  for (const key of ["entry", "dir"]) {
    const rel = relOrEmpty(row[key]);
    if (rel) out[key] = rel;
  }
  if (typeof row.neutralLink === "boolean") out.neutralLink = row.neutralLink;
  if (isText(row.what)) out.what = row.what;
  return out;
}

function relOrEmpty(value) {
  if (!isText(value)) return "";
  const raw = value.trim().replaceAll("\\", "/");
  if (!raw || posix.isAbsolute(raw)) return "";
  const rel = posix.normalize(raw).replace(/\/$/, "");
  if (!rel || rel === "." || rel === ".." || rel.startsWith("../")) return "";
  return rel;
}

function isText(value) {
  return typeof value === "string";
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    return invalid(err);
  }
}

function invalid(_err) {
  return null;
}
