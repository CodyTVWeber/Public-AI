import { exists, isDir, joinPath, readText } from "./ai-health_fs.mjs";
import { GATE_LOG_HINTS, READ_LOG_CANDIDATES } from "./ai-health_const.mjs";
import { homedir } from "node:os";

export async function loadProof(job) {
  const reads = [];
  reads.push(...optionalReadLogs(job));
  reads.push(...(await adapterReads(job)));
  return proofOf(reads);
}

function proofOf(reads) {
  return {
    advisory: true,
    files: tally(reads),
    weak: reads.filter((row) => row.weak).length,
    strong: reads.filter((row) => !row.weak).length,
    sources: [...new Set(reads.map((row) => row.source))],
  };
}

function optionalReadLogs(job) {
  const roots = [job.root, job.home || homedir(), joinPath(homedir(), ".cache", "public-ai")];
  const rows = [];
  for (const root of roots) rows.push(...logsUnder(root));
  if (job.logs) rows.push(...readLogTarget(job.logs, "read-log"));
  return rows;
}

function logsUnder(root) {
  const rows = [];
  for (const rel of READ_LOG_CANDIDATES) rows.push(...readLogFile(joinPath(root, rel), "read-log"));
  rows.push(...scanHintLogs(root));
  return rows;
}

function scanHintLogs(root) {
  const rows = [];
  for (const hint of GATE_LOG_HINTS) {
    const path = joinPath(root, hint);
    if (exists(path)) rows.push(...readLogTarget(path, "gate-log"));
  }
  return rows;
}

function readLogTarget(path, source) {
  if (isDir(path)) return [];
  return readLogFile(path, source);
}

function readLogFile(path, source) {
  const text = readText(path);
  if (!text) return [];
  return text.split("\n").filter(Boolean).flatMap((line) => parseReadLine(line, source));
}

function parseReadLine(line, source) {
  const parsed = tryJson(line);
  if (parsed && (parsed.path || parsed.file || parsed.slug)) return jsonRead(parsed, source);
  return textReads(line, source);
}

function jsonRead(row, source) {
  const path = row.path || row.file || row.slug;
  return [{ path, weak: Boolean(row.weak), source, tool: row.tool || "read" }];
}

function textReads(line, source) {
  return readsFromMessages(line, source);
}

function tryJson(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

async function adapterReads(job) {
  if (!job.logs || !isDir(job.logs)) return [];
  const load = await import("../learn/scripts/adapters/load.mjs");
  const rows = [];
  for (const name of load.adapterNames()) rows.push(...adapterRows(load, name, job.logs));
  return rows;
}

function adapterRows(load, name, dir) {
  const adapter = load.loadAdapter(name);
  const envelopes = adapter.load({ dir, fixturesDir: dir });
  return envelopes.flatMap((env) => readsFromMessages(env.messages, name));
}

function readsFromMessages(messages, source) {
  const text = String(messages || "");
  return [...strongReads(text, source), ...weakReads(text, source)];
}

function strongReads(text, source) {
  return [...text.matchAll(/(?:Read|read_file|readFile)[^\n]{0,80}?([A-Za-z0-9_./-]+\.(?:md|mjs|sh))/g)]
    .map((match) => ({ path: match[1], weak: false, source, tool: "read" }));
}

function weakReads(text, source) {
  return [...text.matchAll(/(?:^|[^\w])(?:cat|head|sed|awk|grep)\s+[^\n]*?([A-Za-z0-9_./-]+\.(?:md|mjs|sh))/g)]
    .map((match) => ({ path: match[1], weak: true, source, tool: "shell" }));
}

function tally(reads) {
  const map = new Map();
  for (const row of reads) bump(map, row);
  return [...map.values()].sort((a, b) => a.path.localeCompare(b.path));
}

function bump(map, row) {
  const cur = map.get(row.path) || { path: row.path, strong: 0, weak: 0 };
  if (row.weak) cur.weak += 1;
  else cur.strong += 1;
  map.set(row.path, cur);
}
