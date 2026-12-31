import { analyzeIssues } from "./analyze.mjs";
import { excludePullRequests } from "./fetch.mjs";
import { inWindow, previousWindow, windowFor } from "./window.mjs";

const TOP_THEMES = 5;
const NONE = "(none)";

export function buildDigest(job) {
  const window = windowFor(job.now, job.schedule);
  const prev = previousWindow(window);
  const { issues, malformed } = prepareIssues(job);
  const analysis = analyzeIssues(issues, { now: stampMs(job.now), areas: job.areas || [] });
  return {
    host: job.host,
    owner: job.owner,
    repo: job.repo,
    window,
    previous_window: prev,
    ...windowCounts({ issues, window, prev }),
    themes: analysis.areas.slice(0, TOP_THEMES),
    duplicates: analysis.duplicates,
    stale: analysis.stale.map((row) => row.number),
    hotspot_overlap: hotspotOverlap(analysis.areas, job.hotspots || []),
    malformed,
  };
}

export function digestSourceId(digest) {
  return `${digest.host}/${digest.owner}/${digest.repo}/${digest.window.id}`;
}

export function digestTitle(digest) {
  return `Issue digest ${digest.owner}/${digest.repo} ${digest.window.id}`;
}

export function digestContext(digest) {
  return [
    `opened: ${digest.opened} (Δ${signed(digest.opened_delta)})`,
    `closed: ${digest.closed} (Δ${signed(digest.closed_delta)})`,
    `themes: ${formatThemes(digest.themes)}`,
    `duplicates: ${formatGroups(digest.duplicates)}`,
    `stale: ${formatNumbers(digest.stale)}`,
    `hotspots: ${formatHotspots(digest.hotspot_overlap)}`,
  ].join("\n");
}

function prepareIssues(job) {
  const raw = job.include_prs === true ? job.issues || [] : excludePullRequests(job.issues || []);
  return splitIssues(raw);
}

function splitIssues(rows) {
  const issues = [];
  const malformed = [];
  for (const row of rows || []) {
    if (!row || typeof row !== "object" || !row.number || !String(row.title || "").trim()) {
      malformed.push(row);
      continue;
    }
    issues.push(row);
  }
  return { issues, malformed };
}

function windowCounts(parts) {
  const opened = countOpened(parts.issues, parts.window);
  const closed = countClosed(parts.issues, parts.window);
  return {
    opened,
    closed,
    opened_delta: opened - countOpened(parts.issues, parts.prev),
    closed_delta: closed - countClosed(parts.issues, parts.prev),
  };
}

function countOpened(issues, window) {
  return issues.filter((issue) => inWindow(issue.created_at, window)).length;
}

function countClosed(issues, window) {
  return issues.filter((issue) => issue.state === "closed" && inWindow(issue.closed_at || issue.updated_at, window)).length;
}

function hotspotOverlap(areas, hotspots) {
  const set = new Set((hotspots || []).map(String));
  if (!set.size) return [];
  return rankedHotspots((areas || []).filter((area) => area.kind === "folder" && set.has(area.name)));
}

function rankedHotspots(areas) {
  return areas
    .map((area) => ({ folder: area.name, numbers: area.issues || [] }))
    .sort((a, b) => b.numbers.length - a.numbers.length || a.folder.localeCompare(b.folder));
}

function stampMs(now) {
  if (typeof now === "number" && Number.isFinite(now)) return now;
  if (typeof now === "string" && now !== "") {
    const ms = Date.parse(now);
    if (Number.isFinite(ms)) return ms;
  }
  return Date.now();
}

function signed(n) {
  return n > 0 ? `+${n}` : String(n);
}

function formatThemes(themes) {
  if (!themes.length) return NONE;
  return themes.map((row) => `${row.name} ${formatNumbers(row.issues || [])}`).join("; ");
}

function formatGroups(groups) {
  if (!groups.length) return NONE;
  return groups.map((row) => formatNumbers(row.numbers)).join("; ");
}

function formatHotspots(rows) {
  if (!rows.length) return NONE;
  return rows.map((row) => `${row.folder} ${formatNumbers(row.numbers)}`).join("; ");
}

function formatNumbers(numbers) {
  if (!numbers || numbers.length === 0) return NONE;
  return numbers.map((n) => `#${n}`).join(" ");
}
