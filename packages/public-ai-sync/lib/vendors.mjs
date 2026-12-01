import { posix } from "node:path";

export const DEFAULT_NEUTRAL_DIR = ".claude";
export const DEFAULT_VENDORS = [
  { name: "claude", entry: "CLAUDE.md", dir: ".claude", neutralLink: true, what: "Claude Code redirect and hooks" },
  { name: "gemini", entry: "GEMINI.md", what: "Gemini redirect" },
];
const HEAD_PATHS = ["rules", "skills", "AI-setup", "AGENTS.md"];
const TAIL_PATHS = [".func-size", ".mr-size", "scripts"];

export function resolveVendors(extra) {
  const byName = new Map(DEFAULT_VENDORS.map((row) => [row.name, row]));
  for (const row of extra.map(cleanRow).filter(Boolean)) {
    byName.set(row.name, { ...byName.get(row.name), ...row });
  }
  return [...byName.values()];
}

export function parseVendorRows(value) {
  const parsed = typeof value === "string" ? parseJson(value) : value;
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
  if (!row || typeof row !== "object" || typeof row.name !== "string" || !row.name.trim()) {
    return null;
  }
  const out = { name: row.name.trim() };
  for (const key of ["entry", "dir"]) addRel(out, key, row[key]);
  if (typeof row.neutralLink === "boolean") out.neutralLink = row.neutralLink;
  if (typeof row.what === "string") out.what = row.what;
  return out;
}

function addRel(out, key, value) {
  const rel = relOrEmpty(value);
  if (rel) out[key] = rel;
}

function relOrEmpty(value) {
  if (typeof value !== "string") return "";
  const raw = value.trim().replaceAll("\\", "/");
  if (!raw || posix.isAbsolute(raw)) return "";
  const rel = posix.normalize(raw).replace(/\/$/, "");
  if (!rel || rel === "." || rel === ".." || rel.startsWith("../")) return "";
  return rel;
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
