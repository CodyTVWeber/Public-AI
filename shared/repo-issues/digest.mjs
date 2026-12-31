import { inWindow, previousWindow, windowFor } from "./window.mjs";

const TITLE_WORDS = 8;
const STALE_DAYS_DEFAULT = 21;
const DAY_MS = 24 * 60 * 60 * 1000;
const TOP_THEMES = 5;
const NONE = "(none)";
const NON_WORD = /[^a-z0-9\s]+/g;

export function buildDigest(job) {
  const window = windowFor(job.now, job.schedule);
  const prev = previousWindow(window);
  const issues = job.issues || [];
  const counts = windowCounts({ issues, window, prev });
  return {
    host: job.host,
    owner: job.owner,
    repo: job.repo,
    window,
    previous_window: prev,
    ...counts,
    themes: topThemes(issues, window),
    duplicates: duplicateGroups(issues),
    stale: staleOpen({ issues, now: job.now, stale_days: job.stale_days }),
    hotspot_overlap: hotspotOverlap(issues, job.hotspots || []),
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

function topThemes(issues, window) {
  const counts = new Map();
  for (const issue of issues) {
    if (!touchedWindow(issue, window)) continue;
    for (const area of issue.areas.length ? issue.areas : [NONE]) {
      bumpTheme(counts, { theme: area, number: issue.number });
    }
  }
  return rankedThemes(counts);
}

function touchedWindow(issue, window) {
  return inWindow(issue.created_at, window)
    || inWindow(issue.updated_at, window)
    || inWindow(issue.closed_at, window);
}

function bumpTheme(counts, part) {
  const row = counts.get(part.theme) || { theme: part.theme, count: 0, numbers: [] };
  row.count += 1;
  row.numbers.push(part.number);
  counts.set(part.theme, row);
}

function rankedThemes(counts) {
  return [...counts.values()]
    .sort((a, b) => b.count - a.count || a.theme.localeCompare(b.theme))
    .slice(0, TOP_THEMES);
}

function duplicateGroups(issues) {
  const groups = new Map();
  for (const issue of issues) {
    const key = titleKey(issue.title);
    if (!key) continue;
    const row = groups.get(key) || { key, numbers: [] };
    row.numbers.push(issue.number);
    groups.set(key, row);
  }
  return rankedDuplicates(groups);
}

function rankedDuplicates(groups) {
  const rows = [...groups.values()].filter((row) => row.numbers.length > 1);
  const mapped = rows.map((row) => ({ key: row.key, numbers: uniqueSorted(row.numbers) }));
  return mapped.sort((a, b) => b.numbers.length - a.numbers.length || a.key.localeCompare(b.key));
}

function titleKey(title) {
  return titleWords(title).join(" ");
}

function titleWords(title) {
  const cleaned = String(title || "").toLowerCase().replace(NON_WORD, " ").trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  return words.slice(0, TITLE_WORDS);
}

function staleOpen(job) {
  const nowMs = Date.parse(stampOf(job.now));
  const days = Number.isFinite(job.stale_days) ? job.stale_days : STALE_DAYS_DEFAULT;
  const cutoff = nowMs - days * DAY_MS;
  const open = job.issues.filter((issue) => issue.state === "open");
  const old = open.filter((issue) => isOlder(issue, cutoff));
  return old.map((issue) => issue.number).sort((a, b) => a - b);
}

function isOlder(issue, cutoff) {
  const stamp = Date.parse(issue.updated_at || issue.created_at || "");
  return Number.isFinite(stamp) && stamp < cutoff;
}

function stampOf(nowInput) {
  if (typeof nowInput === "string") return nowInput;
  return new Date(nowInput || Date.now()).toISOString();
}

function hotspotOverlap(issues, hotspots) {
  const folders = hotspots.map(String).filter(Boolean);
  if (folders.length === 0) return [];
  return folders.map((folder) => overlapRow(issues, folder)).filter((row) => row.numbers.length);
}

function overlapRow(issues, folder) {
  const numbers = issues
    .filter((issue) => issue.areas.some((area) => area === folder || area.startsWith(`${folder}/`)))
    .map((issue) => issue.number);
  return { folder, numbers: uniqueSorted(numbers) };
}

function uniqueSorted(numbers) {
  return [...new Set(numbers)].sort((a, b) => a - b);
}

function signed(n) {
  return n > 0 ? `+${n}` : String(n);
}

function formatThemes(themes) {
  if (!themes.length) return NONE;
  return themes.map((row) => `${row.theme} ${formatNumbers(row.numbers)}`).join("; ");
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
