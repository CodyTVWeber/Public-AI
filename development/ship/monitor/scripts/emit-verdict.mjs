#!/usr/bin/env node
import { readInput } from '../../../intake/scripts/lib/read-input.mjs';
import { append, queuePath, signal, sourceId } from '../../../intake/signal.mjs';

const HELP = 'Usage: emit-verdict.mjs [--input FILE] [--root DIR]';
const SOURCE = 'monitor';
const EMIT = new Set(['degraded', 'unknown']);

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitVerdict(readInput(opts), opts);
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

function emitVerdict(text, opts) {
  const row = parseRow(String(text || '').trim());
  if (!row || !EMIT.has(row.verdict)) return;
  const title = textOf(row.title) || `monitor ${row.verdict}`;
  const actual = textOf(row.actual) || row.verdict;
  const body = signal({
    source: SOURCE,
    source_id: sourceId([title, row.verdict]),
    kind: 'bug',
    title,
    summary: actual,
    actual,
    context: `verdict=${row.verdict}`,
    tier: 'parse',
  });
  append(queuePath(opts.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

function parseRow(trimmed) {
  if (!trimmed) return null;
  try {
    const row = JSON.parse(trimmed);
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
  } catch {
    return null;
  }
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : '';
}

main();
