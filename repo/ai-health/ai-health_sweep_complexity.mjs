import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

export const COVERAGE_ANCHOR = "coverage-before-simplify";
export const COVERAGE_DOC = "shared/tests.md";
export const NONE = "_none_";
export const COL_BRANCHES = "branches";
export const OFFENDER_MAX = 10;
export const CLEANUP_ACTION_BASE =
  "Check test coverage first and build tests if thin. Genuine simplification only; keep behavior.";
export const CLEANUP_ACTION = CLEANUP_ACTION_BASE;

export async function complexityReport(root, opts = {}) {
  const analyze = opts.analyze || defaultAnalyze;
  const raw = await analyze(root);
  const href = opts.href === undefined ? coverageSimplifyHref(root) : opts.href;
  return packComplexity(raw, href);
}

export function complexityFromRaw(rawText, root) {
  const raw = parseJsonText(rawText);
  if (!raw?.hotspots) return null;
  return packComplexity(raw, coverageSimplifyHref(root));
}

export function hotspotFilePaths(rawText) {
  const raw = parseJsonText(rawText);
  const files = raw?.hotspots?.files || [];
  return files.map((row) => row.path).filter(Boolean).slice(0, OFFENDER_MAX);
}

export function packComplexity(raw, href = "") {
  const slim = slimComplexity(raw || {});
  return {
    ...slim,
    cleanup: cleanupRows(raw?.hotspots || slim.hotspots, { href }),
    folder_paths: folderPaths(slim),
  };
}

export function slimComplexity(raw) {
  const hotspots = raw?.hotspots || {};
  return {
    hotspots: {
      files: (hotspots.files || []).map(slimFile),
      folders: (hotspots.folders || []).map(slimFolder),
    },
  };
}

export function cleanupRows(hotspots, opts = {}) {
  const action = cleanupAction(opts.href || "");
  return (hotspots?.files || []).map((row) => cleanupRow(row, action));
}

export function cleanupAction(href) {
  if (!href) return CLEANUP_ACTION_BASE;
  return `Check test coverage first ([${COVERAGE_ANCHOR}](${href})) and build tests if thin. Genuine simplification only; keep behavior.`;
}

export function coverageSimplifyHref(root) {
  const path = join(root, COVERAGE_DOC);
  if (!existsSync(path)) return "";
  const text = readFileSync(path, "utf8");
  if (!text.includes(COVERAGE_ANCHOR)) return "";
  return `${COVERAGE_DOC}#${COVERAGE_ANCHOR}`;
}

export function complexityBodyParts(complexity) {
  const report = complexity || { hotspots: { files: [], folders: [] }, cleanup: [] };
  return [
    "## Complexity hotspots", "",
    "### Files", "", hotspotsFilesTable(report.hotspots?.files || []), "",
    "### Folders", "", hotspotsFoldersTable(report.hotspots?.folders || []), "",
    "## Cleanup", "", cleanupTable(report.cleanup || []),
  ];
}

export function slimComplexityPayload(complexity) {
  return {
    hotspots: complexity?.hotspots || { files: [], folders: [] },
    cleanup: complexity?.cleanup || [],
  };
}

export function cleanupOpen(complexity) {
  return (complexity?.cleanup || []).length > 0;
}

function cleanupRow(row, action) {
  return {
    target: row.path,
    kind: "file",
    lines: row.lines,
    branches: row.branches,
    score: scoreOf(row),
    action,
  };
}

function slimFile(row) {
  return {
    path: row.path,
    lines: row.lines,
    branches: row.branches,
    score: scoreOf(row),
  };
}

function slimFolder(row) {
  return {
    path: row.path,
    files: row.files,
    lines: row.source_lines ?? row.lines,
    branches: row.branches,
    score: scoreOf(row),
  };
}

function scoreOf(row) {
  return row.score ?? row.hotspot_score;
}

function folderPaths(slim) {
  return (slim.hotspots?.folders || []).map((row) => row.path).filter(Boolean);
}

function hotspotsFilesTable(rows) {
  if (!rows.length) return NONE;
  return mdTable(
    ["file", "lines", COL_BRANCHES, "score"],
    rows.map((row) => [row.path, row.lines, row.branches, row.score]),
  );
}

function hotspotsFoldersTable(rows) {
  if (!rows.length) return NONE;
  return mdTable(
    ["folder", "files", "lines", COL_BRANCHES, "score"],
    rows.map((row) => [row.path, row.files, row.lines, row.branches, row.score]),
  );
}

function cleanupTable(rows) {
  if (!rows.length) return NONE;
  return mdTable(
    ["target", "kind", "lines", COL_BRANCHES, "score", "action"],
    rows.map((row) => [row.target, row.kind, row.lines, row.branches, row.score, row.action]),
  );
}

function mdTable(headers, rows) {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map((name) => (numericHeader(name) ? "---:" : "---")).join(" | ")} |`;
  const body = rows.map((cols) => `| ${cols.join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}

function numericHeader(name) {
  return name === "lines" || name === COL_BRANCHES || name === "score" || name === "files";
}

function parseJsonText(text) {
  try {
    return JSON.parse(String(text || "").trim());
  } catch {
    return null;
  }
}

async function defaultAnalyze(root) {
  const configPath = complexityConfigPath(root);
  if (!configPath) return { hotspots: { files: [], folders: [] } };
  const { analyzeRepo } = await import("../../shared/check-complexity_report.mjs");
  const { loadConfig } = await import("../../shared/check-complexity_config.mjs");
  const config = loadConfig(root, { config: configPath, churn: 0 });
  return analyzeRepo(root, config, { churnMap: new Map() });
}

function complexityConfigPath(root) {
  const pack = join(root, "shared", "complexity.json");
  if (existsSync(pack)) return pack;
  const local = join(root, ".ai", "complexity.json");
  return existsSync(local) ? local : "";
}
