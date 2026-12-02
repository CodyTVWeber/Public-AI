#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { signal, sourceId } from '../../scripts/lib/signal.mjs';

const HELP = 'Usage: intake-bug.mjs [--input FILE]';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  for (const line of readInput(opts).split('\n')) emit(admit(line));
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function admit(line) {
  const row = parseRow(line.trim());
  if (!row) return null;
  const title = text(row.title);
  const actual = text(row.actual);
  if (!title || !actual) return null;
  return signal({
    source: 'bug-form',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    greenfield: row.greenfield === true,
    expected: text(row.expected),
    actual,
    desired: text(row.desired),
    context: text(row.steps),
  });
}

function emit(row) {
  if (row) process.stdout.write(`${JSON.stringify(row)}\n`);
}

function parseRow(trimmed) {
  if (!trimmed) return null;
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function readInput(opts) {
  if (opts.input) return readFileSync(opts.input, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

main();
