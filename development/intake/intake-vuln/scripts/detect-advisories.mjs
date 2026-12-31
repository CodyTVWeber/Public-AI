#!/usr/bin/env node
import { parseRow as parseJsonRow, text } from '../../scripts/lib/jsonl.mjs';
import { readInput } from '../../scripts/lib/read-input.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';

const HELP = 'Usage: detect-advisories.mjs [--input FILE] [--root DIR]';
const SOURCE = 'vuln';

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
  const id = text(row.id) || text(row.identifier);
  const pkg = text(row.package);
  if (!id || !pkg) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: row });
    return;
  }
  emitOne({ id, pkg, row, root: opts.root });
}

function parseObject(trimmed) {
  const row = parseJsonRow(trimmed);
  return row && typeof row === 'object' && !Array.isArray(row) ? row : null;
}

function emitOne(job) {
  const advisory = text(job.row.advisory) || text(job.row.actual) || job.id;
  const body = signal({
    source: SOURCE,
    source_id: sourceId([job.id, job.pkg, text(job.row.root)]),
    kind: 'bug',
    title: job.id,
    summary: advisory,
    actual: advisory,
    context: job.pkg,
    occurred_at: text(job.row.occurred_at),
    tier: 'pull',
  });
  append(queuePath(job.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

main();
