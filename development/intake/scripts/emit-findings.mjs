#!/usr/bin/env node
import { parseRow as parseJsonRow } from './lib/jsonl.mjs';
import { readInput } from './lib/read-input.mjs';
import { append, problems, queuePath, signal } from '../signal.mjs';

const HELP = 'Usage: emit-findings.mjs [--input FILE] [--root DIR]';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitAll(readInput(opts), opts);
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

function emitAll(text, opts) {
  for (const line of String(text || '').split('\n')) emitLine(line, opts);
}

function emitLine(line, opts) {
  const trimmed = line.trim();
  if (!trimmed) return;
  const raw = parseRow(trimmed);
  if (!raw) fail('shape');
  const body = signal({ ...raw, tier: raw.tier || 'parse' });
  const found = problems(body);
  if (found.length) fail(found.join(','));
  const stored = append(queuePath(opts.root), body);
  if (!stored.ok) fail(stored.problems.join(','));
  process.stdout.write(`${JSON.stringify(stored.row)}\n`);
}

function parseRow(trimmed) {
  const row = parseJsonRow(trimmed);
  return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
}

function fail(reason) {
  process.stderr.write(`emit-findings: ${reason}\n`);
  process.exit(1);
}

main();
