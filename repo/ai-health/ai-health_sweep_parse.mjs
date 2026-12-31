const OFFENDER_MAX = 10;

export function summarizeOutput(text) {
  const lines = String(text || "").split(/\r?\n/);
  const fail_count = countFails(lines);
  const warn_count = countWarns(lines);
  const top_offenders = topOffenders(lines);
  return { fail_count, warn_count, top_offenders };
}

export function countFails(lines) {
  let n = 0;
  for (const line of lines) {
    if (FAIL_LINE.test(line)) n += 1;
    else n += jsonCount(line, ["errors", "violations", "drift", "duplicates", "cycles", "hard"]);
  }
  return n;
}

export function countWarns(lines) {
  let n = 0;
  for (const line of lines) {
    if (WARN_LINE.test(line)) n += 1;
    else n += jsonCount(line, ["warnings"]);
  }
  return n;
}

export function topOffenders(lines) {
  const found = [];
  for (const line of lines) {
    const hit = offenderOf(line);
    if (hit) found.push(hit);
    pushJsonOffenders(found, line);
  }
  return uniqueKeep(found).slice(0, OFFENDER_MAX);
}

function jsonCount(line, keys) {
  const row = tryJson(line);
  if (!row) return 0;
  return keys.reduce((sum, key) => sum + arrayLen(row[key]), 0);
}

function pushJsonOffenders(found, line) {
  const row = tryJson(line);
  if (!row) return;
  for (const key of ["errors", "warnings", "violations", "drift", "duplicates", "cycles", "hard"]) {
    for (const item of asArray(row[key])) found.push(offenderItem(item));
  }
}

function offenderOf(line) {
  const match = line.match(PATH_LINE);
  return match ? match[1] : "";
}

function offenderItem(item) {
  if (typeof item === "string") return item;
  if (!item || typeof item !== "object") return String(item);
  return item.file || item.path || item.detail || item.name || JSON.stringify(item);
}

function arrayLen(value) {
  return Array.isArray(value) ? value.length : 0;
}

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function tryJson(line) {
  const text = line.trim();
  if (!text.startsWith("{") && !text.startsWith("[")) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function uniqueKeep(rows) {
  const seen = new Set();
  const out = [];
  for (const row of rows) {
    const key = String(row || "").trim();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(key);
  }
  return out;
}

const FAIL_LINE = /\b(FAIL|error|ERROR|violation|blocked)\b/;
const WARN_LINE = /\b(WARN|warning|WARNING)\b/;
const PATH_LINE = /(?:^|\s)((?:\.\/)?[A-Za-z0-9_.@/-]+\.[A-Za-z0-9]+)(?::\d+)?/;
