#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const HELP = `Usage: read-signals.mjs [--queue PATH] [--limit N]   (-h|--help)
Reads admitted intake signals from a JSONL queue. Default queue: .ai/intake/signals.jsonl
Stdout JSON: {path, count, signals[]}. Missing or empty file → count 0, signals [].
Exit: 0 ok, 2 usage`;

const DEFAULT_QUEUE = '.ai/intake/signals.jsonl';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) {
    console.error(HELP);
    process.exit(2);
  }
  const path = resolve(opts.queue || DEFAULT_QUEUE);
  const signals = load(path, opts.limit);
  process.stdout.write(`${JSON.stringify({ path, count: signals.length, signals })}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (arg === '--limit' && argv[i + 1]) opts.limit = Number(argv[++i]);
    else opts.bad = true;
  }
  if (opts.limit !== undefined && (!Number.isInteger(opts.limit) || opts.limit < 0)) opts.bad = true;
  return opts;
}

function load(path, limit) {
  if (!existsSync(path)) return [];
  const rows = [];
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const row = parseLine(line);
    if (!row) continue;
    rows.push(row);
    if (limit !== undefined && rows.length >= limit) break;
  }
  return rows;
}

function parseLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  try {
    const row = JSON.parse(trimmed);
    return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
  } catch {
    return null;
  }
}

main();
