#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname } from "node:path";

const EXIT = { ready: 0, waiting: 1, empty: 2, usage: 3 };
const MS_PER_SECOND = 1000;
const MS_PER_MINUTE = 60 * MS_PER_SECOND;
const HELP = `Usage: heavy-work-debounce_queue.mjs --queue FILE --tombstone FILE (--quiet-seconds N | --quiet-minutes N) [--now ISO|epoch] [--mark-done|--commit]`;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return finishHelp();
  if (!validOpts(opts)) return finishUsage();
  const nowMs = clockMs(opts.now);
  if (Number.isNaN(nowMs)) return finishUsage();
  return finishBatch(opts, nowMs);
}

function finishHelp() {
  process.stdout.write(`${HELP}\n`);
  process.exit(EXIT.ready);
}

function finishUsage() {
  process.stderr.write(`${HELP}\n`);
  process.exit(EXIT.usage);
}

function finishBatch(opts, nowMs) {
  const result = selectBatch({
    items: loadQueue(opts.queue),
    done: loadTombstones(opts.tombstone),
    quietMs: opts.quietMs,
    nowMs,
  });
  if (result.status === "ready" && opts.commit) writeTombstones(opts.tombstone, result.ids);
  process.stdout.write(`${JSON.stringify(result)}\n`);
  process.exit(EXIT[result.status]);
}

function validOpts(opts) {
  return !opts.bad && opts.queue && opts.tombstone && opts.quietMs != null;
}

function parseArgs(argv) {
  let opts = { commit: false, bad: false };
  for (let i = 0; i < argv.length; i += 1) {
    const step = nextArg(argv, i);
    if (!step) return { ...opts, bad: true };
    opts = { ...opts, ...step.fields };
    i = step.next;
  }
  return opts;
}

function nextArg(argv, i) {
  const arg = argv[i];
  if (arg === "-h" || arg === "--help") return { next: i, fields: { help: true } };
  if (arg === "--mark-done" || arg === "--commit") return { next: i, fields: { commit: true } };
  if (arg === "--queue") return valueField(argv, i, "queue");
  if (arg === "--tombstone") return valueField(argv, i, "tombstone");
  if (arg === "--now") return valueField(argv, i, "now");
  if (arg === "--quiet-seconds") return quietField(argv, i, MS_PER_SECOND);
  if (arg === "--quiet-minutes") return quietField(argv, i, MS_PER_MINUTE);
  return null;
}

function valueField(argv, i, key) {
  const value = argv[i + 1];
  if (!value) return null;
  return { next: i + 1, fields: { [key]: value } };
}

function quietField(argv, i, unitMs) {
  const value = argv[i + 1];
  if (!value) return null;
  const quietMs = Number(value) * unitMs;
  if (!Number.isFinite(Number(value)) || Number(value) < 0) return null;
  return { next: i + 1, fields: { quietMs } };
}

function clockMs(value) {
  if (value == null || value === "") return Date.now();
  if (/^\d+$/.test(value)) return Number(value);
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? NaN : parsed;
}

function loadQueue(file) {
  if (!existsSync(file)) return [];
  return queueLines(readFileSync(file, "utf8"));
}

function queueLines(text) {
  return text.split(/\r?\n/).map(parseLine).filter(Boolean);
}

function parseLine(line) {
  const text = line.trim();
  if (!text) return null;
  return text.startsWith("{") ? parseJsonItem(text) : parsePlainItem(text);
}

function parseJsonItem(text) {
  try {
    const row = JSON.parse(text);
    return itemOf(row.id ?? row.item_id, row.ts ?? row.timestamp ?? row.time);
  } catch {
    return null;
  }
}

function parsePlainItem(text) {
  const parts = text.split(/[\s,]+/).filter(Boolean);
  if (parts.length < 2) return null;
  return itemOf(parts[0], parts.slice(1).join(" "));
}

function itemOf(rawId, rawTs) {
  const id = stringId(rawId);
  const ts = timestampMs(rawTs);
  return id && !Number.isNaN(ts) ? { id, ts } : null;
}

function stringId(value) {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value !== "string") return "";
  return value.trim();
}

function timestampMs(value) {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value !== "string" || !value.trim()) return NaN;
  if (/^\d+$/.test(value.trim())) return Number(value.trim());
  return Date.parse(value);
}

function loadTombstones(file) {
  if (!existsSync(file)) return new Set();
  return new Set(tombstoneLines(readFileSync(file, "utf8")));
}

function tombstoneLines(text) {
  return text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
}

function selectBatch(job) {
  const pending = dedupePending(job.items, job.done);
  if (!pending.length) return emptyResult();
  const latestTs = Math.max(...pending.map((item) => item.ts));
  const latestAgeMs = job.nowMs - latestTs;
  const ids = pending.map((item) => item.id);
  if (latestAgeMs < job.quietMs) return { status: "waiting", ids, items: pending, latestAgeMs };
  return { status: "ready", ids, items: pending, latestAgeMs };
}

function emptyResult() {
  return { status: "empty", ids: [], items: [], latestAgeMs: null };
}

function dedupePending(items, done) {
  const byId = new Map();
  for (const item of items) mergePending(byId, done, item);
  return [...byId.values()].sort(byTsThenId);
}

function mergePending(byId, done, item) {
  if (done.has(item.id)) return;
  const prior = byId.get(item.id);
  if (!prior || item.ts >= prior.ts) byId.set(item.id, item);
}

function byTsThenId(a, b) {
  return a.ts - b.ts || a.id.localeCompare(b.id);
}

function writeTombstones(file, ids) {
  if (!ids.length) return;
  mkdirSync(dirname(file), { recursive: true });
  appendFileSync(file, `${ids.join("\n")}\n`, "utf8");
}

main();
