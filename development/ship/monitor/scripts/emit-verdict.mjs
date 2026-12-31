#!/usr/bin/env node
import { parseEmitArgs, parseJsonObject, printSignal, writeSignal } from '../../../intake/emit.mjs';
import { readInput } from '../../../intake/scripts/lib/read-input.mjs';
import { sourceId } from '../../../intake/signal.mjs';

const HELP = 'Usage: emit-verdict.mjs [--input FILE] [--root DIR]';
const SOURCE = 'monitor';
const EMIT = new Set(['degraded', 'unknown']);

function main() {
  const opts = parseEmitArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitVerdict(readInput(opts), opts);
}

function emitVerdict(text, opts) {
  const row = parseJsonObject(text);
  if (!row || !EMIT.has(row.verdict)) return;
  const title = textOf(row.title) || `monitor ${row.verdict}`;
  const actual = textOf(row.actual) || row.verdict;
  printSignal(writeSignal(opts.root, {
    source: SOURCE,
    source_id: sourceId([title, row.verdict]),
    kind: 'bug',
    title,
    summary: actual,
    actual,
    context: `verdict=${row.verdict}`,
    tier: 'parse',
  }));
}

function textOf(value) {
  return typeof value === 'string' ? value.trim() : '';
}

main();
