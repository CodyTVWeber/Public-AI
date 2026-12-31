import { areaMap, buildAreaCatalog } from "./ai-health_issues_areas.mjs";
import { duplicateClusters, normalizeTitle, titleSimilarity } from "./ai-health_issues_dupes.mjs";

export const STALE_DAYS = 21;
export const WINDOW_SHORT = 7;
export const WINDOW_LONG = 28;
export const MS_PER_DAY = 24 * 60 * 60 * 1000;
export const BOT_LOGIN = /\[bot\]$/i;

export { buildAreaCatalog, normalizeTitle, titleSimilarity };

export function analyzeIssues(issues, opts = {}) {
  const now = opts.now || Date.now();
  const rows = (issues || []).map(normalizeIssue);
  return {
    open: countState(rows, "open"),
    closed: countState(rows, "closed"),
    by_label: countByLabel(rows),
    opened: windowCounts(rows, "created_at", now),
    closed_recent: closedWindow(rows, now),
    stale: staleOpen(rows, now),
    duplicates: duplicateClusters(rows),
    areas: areaMap(rows, opts.areas || []),
    authors: authorCounts(rows),
  };
}

export function isAutomationAuthor(user) {
  if (!user) return false;
  if (String(user.type || "") === "Bot") return true;
  return BOT_LOGIN.test(String(user.login || ""));
}

function closedWindow(rows, now) {
  return windowCounts(rows.filter((row) => row.state === "closed"), "closed_at", now);
}

function normalizeIssue(row) {
  return {
    number: row.number,
    title: row.title || "",
    body: row.body || "",
    state: row.state || "open",
    labels: labelNames(row.labels),
    user: row.user || {},
    created_at: row.created_at || "",
    updated_at: row.updated_at || row.created_at || "",
    closed_at: row.closed_at || "",
  };
}

function labelNames(labels) {
  return (labels || []).map((row) => (typeof row === "string" ? row : row?.name)).filter(Boolean);
}

function countState(rows, state) {
  return rows.filter((row) => row.state === state).length;
}

function countByLabel(rows) {
  const counts = new Map();
  for (const row of rows) {
    for (const name of row.labels) counts.set(name, (counts.get(name) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

function windowCounts(rows, field, now) {
  return {
    d7: rows.filter((row) => withinDays(row[field], now, WINDOW_SHORT)).length,
    d28: rows.filter((row) => withinDays(row[field], now, WINDOW_LONG)).length,
  };
}

function staleOpen(rows, now) {
  return rows
    .filter((row) => row.state === "open")
    .filter((row) => ageDays(row.updated_at, now) >= STALE_DAYS)
    .map((row) => staleRow(row, now))
    .sort((a, b) => b.days - a.days || a.number - b.number);
}

function staleRow(row, now) {
  return {
    number: row.number,
    title: row.title,
    days: Math.floor(ageDays(row.updated_at, now)),
    labels: row.labels,
  };
}

function authorCounts(rows) {
  let automation = 0;
  let human = 0;
  for (const row of rows) {
    if (isAutomationAuthor(row.user)) automation += 1;
    else human += 1;
  }
  return { automation, human };
}

function withinDays(iso, now, days) {
  if (!iso) return false;
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return false;
  return now - then <= days * MS_PER_DAY && now - then >= 0;
}

function ageDays(iso, now) {
  const then = Date.parse(iso);
  if (!Number.isFinite(then)) return 0;
  return (now - then) / MS_PER_DAY;
}
