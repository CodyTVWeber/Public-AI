import { existsSync } from "node:fs";
import { join } from "node:path";
import { gitFiles } from "./ai-health_fs.mjs";
import { fetchAllIssues } from "./ai-health_issues_fetch.mjs";
import { analyzeIssues, buildAreaCatalog } from "./ai-health_issues_analyze.mjs";

export const TOP_AREAS = 10;
export const TOP_STALE = 15;
export const TOP_DUPES = 10;
const NONE = "_none_";

export async function issuesReport(opts = {}) {
  const fetched = opts.issues
    ? { ok: true, reason: "", issues: opts.issues }
    : await (opts.fetchIssues || fetchAllIssues)(opts);
  if (!fetched.ok) return skippedReport(fetched.reason || "fetch-failed");
  const areas = opts.areas || buildAreaCatalog(opts.files || gitFiles(opts.root || "."));
  const signals = analyzeIssues(fetched.issues, { now: opts.now, areas });
  const hotspots = opts.hotspotFolders || await loadHotspotFolders(opts.root);
  return packSignals(signals, hotspots);
}

export function issuesBodyParts(issues) {
  const report = issues || skippedReport("absent");
  if (report.skipped) return skipBody(report.reason || "unavailable");
  return fullBody(report);
}

export function slimIssues(issues) {
  if (!issues || issues.skipped) {
    return { skipped: true, reason: issues?.reason || "absent" };
  }
  return {
    advisory: true,
    skipped: false,
    open: issues.open,
    closed: issues.closed,
    by_label: issues.by_label || [],
    opened: issues.opened || {},
    closed_recent: issues.closed_recent || {},
    stale: (issues.stale || []).slice(0, TOP_STALE),
    duplicates: (issues.duplicates || []).slice(0, TOP_DUPES),
    areas: (issues.areas || []).slice(0, TOP_AREAS),
    authors: issues.authors || {},
    hotspot_overlap: issues.hotspot_overlap || [],
  };
}

export async function loadHotspotFolders(root) {
  if (!root) return [];
  try {
    return await hotspotFoldersFromComplexity(root);
  } catch {
    return [];
  }
}

function packSignals(signals, hotspots) {
  return {
    advisory: true,
    skipped: false,
    reason: "",
    ...signals,
    hotspot_overlap: hotspotOverlap(signals.areas, hotspots),
  };
}

function skipBody(reason) {
  return ["## Issues", "", `_skipped: ${reason}_`];
}

function fullBody(report) {
  return [
    "## Issues", "", countsLine(report), "",
    "### Top areas", "", areasTable(report.areas || []), "",
    "### Stale (≥21d)", "", staleTable(report.stale || []), "",
    "### Duplicate clusters", "", dupesTable(report.duplicates || []), "",
    "### Hotspot overlap", "", overlapTable(report.hotspot_overlap || []),
  ];
}

function skippedReport(reason) {
  return {
    advisory: true,
    skipped: true,
    reason,
    open: 0,
    closed: 0,
    by_label: [],
    opened: { d7: 0, d28: 0 },
    closed_recent: { d7: 0, d28: 0 },
    stale: [],
    duplicates: [],
    areas: [],
    authors: { automation: 0, human: 0 },
    hotspot_overlap: [],
  };
}

async function hotspotFoldersFromComplexity(root) {
  const configPath = complexityConfigPath(root);
  if (!configPath) return [];
  const { analyzeRepo } = await import("../../shared/check-complexity_report.mjs");
  const { loadConfig } = await import("../../shared/check-complexity_config.mjs");
  const config = loadConfig(root, { config: configPath, churn: 0 });
  const report = analyzeRepo(root, config, { churnMap: new Map() });
  return folderPaths(report);
}

function complexityConfigPath(root) {
  const pack = join(root, "shared", "complexity.json");
  if (existsSync(pack)) return pack;
  const local = join(root, ".ai", "complexity.json");
  return existsSync(local) ? local : "";
}

function folderPaths(report) {
  return (report.hotspots?.folders || []).map((row) => row.path).filter(Boolean);
}

function hotspotOverlap(areas, hotspots) {
  const set = new Set((hotspots || []).map((path) => String(path)));
  if (!set.size) return [];
  return rankedOverlap(areas || [], set);
}

function rankedOverlap(areas, set) {
  const hits = areas.filter((area) => area.kind === "folder" && set.has(area.name));
  const rows = hits.map((area) => ({ folder: area.name, issue_count: area.count, issues: area.issues }));
  return rows.sort(byIssueCount);
}

function byIssueCount(a, b) {
  return b.issue_count - a.issue_count || a.folder.localeCompare(b.folder);
}

function countsLine(report) {
  const authors = report.authors || {};
  const opened = report.opened || {};
  const closed = report.closed_recent || {};
  return [
    `Open ${report.open} · closed ${report.closed}`,
    `opened 7d/28d ${opened.d7 || 0}/${opened.d28 || 0}`,
    `closed 7d/28d ${closed.d7 || 0}/${closed.d28 || 0}`,
    `automation ${authors.automation || 0} · human ${authors.human || 0}`,
    `stale ${(report.stale || []).length} · dupe clusters ${(report.duplicates || []).length}`,
  ].join(" · ");
}

function areasTable(rows) {
  const top = rows.slice(0, TOP_AREAS);
  if (!top.length) return NONE;
  return mdTable(
    ["area", "kind", "count", "issues"],
    top.map((row) => [row.name, row.kind, row.count, (row.issues || []).join(", ")]),
  );
}

function staleTable(rows) {
  const top = rows.slice(0, TOP_STALE);
  if (!top.length) return NONE;
  return mdTable(
    ["#", "days", "title"],
    top.map((row) => [row.number, row.days, esc(row.title)]),
  );
}

function dupesTable(rows) {
  const top = rows.slice(0, TOP_DUPES);
  if (!top.length) return NONE;
  return mdTable(
    ["numbers", "score", "titles"],
    top.map((row) => [row.numbers.join(", "), row.score, esc((row.titles || []).join(" / "))]),
  );
}

function overlapTable(rows) {
  if (!rows.length) return NONE;
  return mdTable(
    ["folder", "issues", "count"],
    rows.map((row) => [row.folder, (row.issues || []).join(", "), row.issue_count]),
  );
}

function mdTable(headers, rows) {
  const head = `| ${headers.join(" | ")} |`;
  const sep = `| ${headers.map((name) => (isNumericHeader(name) ? "---:" : "---")).join(" | ")} |`;
  const body = rows.map((cols) => `| ${cols.join(" | ")} |`);
  return [head, sep, ...body].join("\n");
}

function isNumericHeader(name) {
  return name === "#" || name === "days" || name === "count" || name === "score";
}

function esc(text) {
  return String(text || "").replace(/\|/g, "\\|");
}
