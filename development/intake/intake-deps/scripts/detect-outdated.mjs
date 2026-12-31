#!/usr/bin/env node
import { parseRow as parseJsonRow, text } from '../../scripts/lib/jsonl.mjs';
import { readInput } from '../../scripts/lib/read-input.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';

const HELP = 'Usage: detect-outdated.mjs [--input FILE] [--root DIR]';
const SOURCE = 'deps';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  for (const line of readInput(opts).split('\n')) admitLine(line, opts);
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

function admitLine(line, opts) {
  const trimmed = line.trim();
  if (!trimmed) return;
  const row = parseObject(trimmed);
  if (!row) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: trimmed });
    return;
  }
  const pkg = text(row.package) || text(row.name);
  const actual = text(row.wanted) || text(row.actual) || text(row.current);
  if (!pkg || !actual) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: row });
    return;
  }
  emitOne({ pkg, actual, row, root: opts.root });
}

function parseObject(trimmed) {
  const row = parseJsonRow(trimmed);
  return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
}

function emitOne(job) {
  const body = signal({
    source: SOURCE,
    source_id: sourceId([job.pkg, job.actual, text(job.row.root)]),
    kind: 'chore',
    title: job.pkg,
    summary: job.actual,
    actual: job.actual,
    context: text(job.row.current),
    occurred_at: text(job.row.occurred_at),
    tier: 'pull',
  });
  append(queuePath(job.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

main();
