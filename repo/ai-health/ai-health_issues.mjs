import { gitFiles } from "./ai-health_fs.mjs";
import { fetchAllIssues } from "./ai-health_issues_fetch.mjs";
import { analyzeIssues, buildAreaCatalog } from "./ai-health_issues_analyze.mjs";
import { complexityReport } from "./ai-health_sweep_complexity.mjs";
import { mdTable, NONE } from "./ai-health_md-table.mjs";

export const TOP_AREAS = 10;
export const TOP_STALE = 15;
export const TOP_DUPES = 10;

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
    return complexityReport(root).folder_paths || [];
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
  return mdTable({
    headers: ["area", "kind", "count", "issues"],
    rows: rows.slice(0, TOP_AREAS).map((row) => [
      row.name, row.kind, row.count, (row.issues || []).join(", "),
    ]),
    right: ["count"],
    empty: NONE,
  });
}

function staleTable(rows) {
  return mdTable({
    headers: ["#", "days", "title"],
    rows: rows.slice(0, TOP_STALE).map((row) => [row.number, row.days, esc(row.title)]),
    right: ["#", "days"],
    empty: NONE,
  });
}

function dupesTable(rows) {
  return mdTable({
    headers: ["numbers", "score", "titles"],
    rows: rows.slice(0, TOP_DUPES).map((row) => [
      row.numbers.join(", "), row.score, esc((row.titles || []).join(" / ")),
    ]),
    right: ["score"],
    empty: NONE,
  });
}

function overlapTable(rows) {
  return mdTable({
    headers: ["folder", "issues", "count"],
    rows: rows.map((row) => [row.folder, (row.issues || []).join(", "), row.issue_count]),
    right: ["count"],
    empty: NONE,
  });
}

function esc(text) {
  return String(text || "").replace(/\|/g, "\\|");
}
