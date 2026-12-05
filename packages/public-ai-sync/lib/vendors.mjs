import { posix } from "node:path";

export const DEFAULT_NEUTRAL_DIR = ".ai";
export const DEFAULT_VENDORS = [
  { name: "claude", entry: "CLAUDE.md", dir: ".claude", neutralLink: true, what: "Claude Code redirect and hooks" },
  { name: "gemini", entry: "GEMINI.md", what: "Gemini redirect" },
];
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
  const entries = vendors.map((row) => row.entry);
  const dirs = vendors.map((row) => row.dir);
  const all = [...HEAD_PATHS, ...entries, "PRIVACY.md", neutralDir, ...dirs, ...TAIL_PATHS];
  return [...new Set(all.filter(Boolean))];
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
