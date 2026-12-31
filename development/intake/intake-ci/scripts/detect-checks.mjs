#!/usr/bin/env node
import { readInput } from '../../scripts/lib/read-input.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';

const HELP = 'Usage: detect-checks.mjs [--input FILE] [--root DIR]';
const SOURCE = 'ci';
const FAILURE = 'failure';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitFailed(collect(readInput(opts), opts), opts);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function collect(text, opts) {
  const failed = new Map();
  for (const line of String(text || '').split('\n')) admitLine({ line, failed, opts });
  return failed;
}

function admitLine(job) {
  const trimmed = job.line.trim();
  if (!trimmed) return;
  const row = parseRow(trimmed);
  if (!row) {
    writeUnparsed({ root: job.opts.root, source: SOURCE, item: trimmed });
    return;
  }
  if (!isFailed(row)) return;
  const title = text(row.name);
  if (!title) {
    writeUnparsed({ root: job.opts.root, source: SOURCE, item: row });
    return;
  }
  if (!job.failed.has(title)) job.failed.set(title, row);
}

function parseRow(trimmed) {
  try {
    const row = JSON.parse(trimmed);
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
  } catch {
    return null;
  }
}

function isFailed(row) {
  if (row.conclusion === FAILURE) return true;
  return typeof row.exit === 'number' && row.exit !== 0;
}

function emitFailed(failed, opts) {
  for (const [title, row] of failed) emitOne({ title, row, root: opts.root });
}

function emitOne(job) {
  const actual = text(job.row.log_tail) || `exit ${job.row.exit ?? FAILURE}`;
  const body = signal({
    source: SOURCE,
    source_id: sourceId([job.title]),
    kind: 'bug',
    title: job.title,
    summary: actual,
    actual,
    occurred_at: text(job.row.occurred_at),
    tier: 'parse',
  });
  append(queuePath(job.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

main();
