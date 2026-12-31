#!/usr/bin/env node
import { readInput } from '../../scripts/lib/read-input.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';

const HELP = 'Usage: detect-window.mjs [--input FILE] [--root DIR] [--since ISO] [--since-hours N] [--warn-threshold N] [--production-read true|false]';
const SOURCE = 'logs';
const DEFAULT_WARN = 3;
const DEFAULT_HOURS = 24;
const MS_PER_HOUR = 3600000;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
const ISO = /\d{4}-\d{2}-\d{2}t[\d:.+-z]+/gi;
const HEX = /\b[0-9a-f]{8,}\b/gi;
const NUM = /\b\d+\b/g;
const JOB_FAIL = /\b(sync|cron)\b.*\b(fail|failed|failure|error)\b|\b(fail|failed|failure|error)\b.*\b(sync|cron)\b/i;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  if (opts.productionRead === false) {
    process.stderr.write('no access\n');
    process.exit(0);
  }
  emitQualified(collect(readInput(opts), opts), opts);
}

function parseArgs(argv) {
  const opts = { warnThreshold: DEFAULT_WARN, sinceHours: DEFAULT_HOURS, productionRead: true };
  for (let i = 0; i < argv.length; i++) {
    const step = readArg(argv, i);
    if (!step) return { bad: true };
    Object.assign(opts, step.patch);
    i = step.next;
  }
  opts.since = opts.since || hoursAgo(opts.sinceHours);
  return opts;
}

function readArg(argv, i) {
  const arg = argv[i];
  if (arg === '-h' || arg === '--help') return { patch: { help: true }, next: i };
  if (arg === '--input' && argv[i + 1]) return { patch: { input: argv[i + 1] }, next: i + 1 };
  if (arg === '--root' && argv[i + 1]) return { patch: { root: argv[i + 1] }, next: i + 1 };
  if (arg === '--since' && argv[i + 1]) return { patch: { since: argv[i + 1] }, next: i + 1 };
  if (arg === '--since-hours' && argv[i + 1]) return { patch: { sinceHours: Number(argv[i + 1]) }, next: i + 1 };
  if (arg === '--warn-threshold' && argv[i + 1]) return { patch: { warnThreshold: Number(argv[i + 1]) }, next: i + 1 };
  if (arg === '--production-read' && argv[i + 1]) return { patch: { productionRead: argv[i + 1] !== 'false' }, next: i + 1 };
  return null;
}

function collect(text, opts) {
  const groups = new Map();
  for (const line of String(text || '').split('\n')) admitLine({ line, groups, opts });
  return groups;
}

function admitLine(job) {
  const trimmed = job.line.trim();
  if (!trimmed) return;
  const row = parseRow(trimmed);
  if (!row) {
    writeUnparsed({ root: job.opts.root, source: SOURCE, item: trimmed });
    return;
  }
  if (!inWindow(row, job.opts.since)) return;
  addRow(job.groups, row);
}

function parseRow(trimmed) {
  try {
    const row = JSON.parse(trimmed);
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
  } catch {
    return null;
  }
}

function inWindow(row, since) {
  const stamp = stampOf(row);
  if (!stamp) return true;
  return stamp >= since;
}

function addRow(groups, row) {
  const key = signatureOf(row);
  const group = groups.get(key) || emptyGroup(row, key);
  group.rows.push(row);
  groups.set(key, group);
}

function emptyGroup(row, key) {
  return { key, rows: [], sample: row };
}

function signatureOf(row) {
  return [normalize(row.message), normalize(row.stack), text(row.service)].join('\n');
}

function normalize(value) {
  return collapse(stripIds(text(value).toLowerCase()));
}

function stripIds(value) {
  return stripHex(stripUuid(value));
}

function stripUuid(value) {
  return value.replace(UUID, ' ').replace(ISO, ' ');
}

function stripHex(value) {
  return value.replace(HEX, ' ').replace(NUM, ' ');
}

function collapse(value) {
  return value.replace(/\s+/g, ' ').trim();
}

function emitQualified(groups, opts) {
  for (const group of groups.values()) {
    if (!qualifies(group, opts.warnThreshold)) continue;
    emitGroup(group, opts);
  }
}

function qualifies(group, warnThreshold) {
  if (group.rows.some(isError)) return true;
  if (group.rows.some(isJobFail)) return true;
  return group.rows.filter(isWarn).length >= warnThreshold;
}

function isError(row) {
  return text(row.level).toLowerCase() === 'error';
}

function isWarn(row) {
  return text(row.level).toLowerCase() === 'warn';
}

function isJobFail(row) {
  const job = `${text(row.job)} ${text(row.kind)} ${text(row.message)}`;
  return JOB_FAIL.test(job);
}

function emitGroup(group, opts) {
  const row = group.sample;
  const message = text(row.message);
  const service = text(row.service);
  const body = signal({
    source: SOURCE,
    source_id: sourceId([group.key]),
    kind: 'bug',
    title: service ? `${service}: ${message}` : message,
    summary: message,
    actual: message,
    context: `level=${text(row.level)}\nservice=${service}\ncount=${group.rows.length}`,
    occurred_at: stampOf(row),
    tier: 'parse',
  });
  append(queuePath(opts.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

function hoursAgo(hours) {
  return new Date(Date.now() - Number(hours) * MS_PER_HOUR).toISOString();
}

function stampOf(row) {
  const raw = row.occurred_at || row.timestamp || row.time || row.ts;
  return typeof raw === 'string' ? raw : '';
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

main();
