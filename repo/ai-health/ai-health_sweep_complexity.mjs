import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyzeRepo } from "../../shared/check-complexity_report.mjs";
import { loadConfig, parseArgs } from "../../shared/check-complexity_config.mjs";
import { mdTable, NONE } from "./ai-health_md-table.mjs";

export const COVERAGE_ANCHOR = "coverage-before-simplify";
export const COVERAGE_HEADING = "Coverage before simplify";
export const COVERAGE_DOC = "shared/tests.md";
export const OFFENDER_MAX = 10;
export const CLEANUP_ACTION =
  "Check test coverage first and build tests if thin. Genuine simplification only; keep behavior.";
const BRANCHES = "branches";
const NUM = ["lines", BRANCHES, "score", "files"];
const CFG = "complexity.json";

export function complexityReport(root, opts = {}) {
  const raw = opts.raw || (opts.analyze ? opts.analyze(root) : analyzeRoot(root));
  const href = opts.href === undefined ? coverageSimplifyHref(root) : opts.href;
  const hotspots = raw?.hotspots || { files: [], folders: [] };
  return {
    hotspots,
    cleanup: cleanupRows(hotspots.files || [], href),
    folder_paths: (hotspots.folders || []).map((row) => row.path).filter(Boolean),
  };
}

export function cleanupRows(files, href = "") {
  const action = cleanupAction(href);
  return files.map((row) => ({
    target: row.path, kind: "file", lines: row.lines, branches: row.branches,
    score: row.hotspot_score ?? row.score, action,
  }));
}

export function cleanupAction(href) {
  if (!href) return CLEANUP_ACTION;
  return `Check test coverage first ([${COVERAGE_ANCHOR}](${href})) and build tests if thin. Genuine simplification only; keep behavior.`;
}

export function coverageSimplifyHref(root) {
  const path = join(root, COVERAGE_DOC);
  if (!existsSync(path)) return "";
  if (!readFileSync(path, "utf8").includes(COVERAGE_HEADING)) return "";
  return `${COVERAGE_DOC}#${COVERAGE_ANCHOR}`;
}

export function complexityBodyParts(complexity) {
  const files = complexity?.hotspots?.files || [];
  const folders = complexity?.hotspots?.folders || [];
  const cleanup = complexity?.cleanup || [];
  return [
    "## Complexity hotspots", "", "### Files", "",
    table(["file", "lines", BRANCHES, "score"],
      files.map((r) => [r.path, r.lines, r.branches, r.hotspot_score ?? r.score])), "",
    "### Folders", "",
    table(["folder", "files", "lines", BRANCHES, "score"],
      folders.map((r) => [r.path, r.files, r.source_lines ?? r.lines, r.branches, r.hotspot_score ?? r.score])), "",
    "## Cleanup", "",
    table(["target", "kind", "lines", BRANCHES, "score", "action"],
      cleanup.map((r) => [r.target, r.kind, r.lines, r.branches, r.score, r.action])),
  ];
}

export function complexityPayload(complexity) {
  return {
    hotspots: complexity?.hotspots || { files: [], folders: [] },
    cleanup: complexity?.cleanup || [],
  };
}

export function cleanupOpen(complexity) {
  return (complexity?.cleanup || []).length > 0;
}

function table(headers, rows) {
  return mdTable({ headers, rows, right: NUM, empty: NONE });
}

function analyzeRoot(root) {
  const config = complexityConfigPath(root);
  if (!config) return { hotspots: { files: [], folders: [] } };
  const args = parseArgs(["--config", config, "--churn", "0"]);
  return analyzeRepo(root, loadConfig(root, args), { churnMap: new Map() });
}

function complexityConfigPath(root) {
  for (const rel of [join("shared", CFG), join(".ai", CFG)]) {
    const path = join(root, rel);
    if (existsSync(path)) return path;
  }
  return "";
}
