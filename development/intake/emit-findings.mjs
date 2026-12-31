#!/usr/bin/env node
import { readInput } from './scripts/lib/read-input.mjs';
import { parseEmitArgs, parseJsonObject, printSignal, writeSignal } from './emit.mjs';
import { problems, signal } from './signal.mjs';

const HELP = 'Usage: emit-findings.mjs [--input FILE] [--root DIR]';

function main() {
  const opts = parseEmitArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitAll(readInput(opts), opts);
}

function emitAll(text, opts) {
  for (const line of String(text || '').split('\n')) emitLine(line, opts);
}

function emitLine(line, opts) {
  const trimmed = line.trim();
  if (!trimmed) return;
  const raw = parseJsonObject(trimmed);
  if (!raw) fail('shape');
  const body = signal({ ...raw, tier: raw.tier || 'parse' });
  const found = problems(body);
  if (found.length) fail(found.join(','));
  const stored = writeSignal(opts.root, body);
  if (!stored.ok) fail(stored.problems.join(','));
  printSignal(stored);
}

function fail(reason) {
  process.stderr.write(`emit-findings: ${reason}\n`);
  process.exit(1);
}

main();
