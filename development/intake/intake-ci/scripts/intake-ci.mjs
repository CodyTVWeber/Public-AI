#!/usr/bin/env node
import { parseRow, runJsonl, text } from '../../scripts/lib/jsonl.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';

const HELP = 'Usage: intake-ci.mjs [--input FILE] [--root DIR] [--cursor POS]';
const FAILURE = 'failure';
const SOURCE = 'ci';

function main() {
  runJsonl(process.argv.slice(2), { help: HELP, source: SOURCE, admit });
}

function admit(line, opts) {
  const row = parseRow(line.trim());
  if (!row || row.conclusion !== FAILURE) return null;
  const title = text(row.name);
  if (!title) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: row });
    return null;
  }
  return admitCi({ opts, title, row });
}

function admitCi(job) {
  const actual = text(job.row.log_tail);
  const built = signal({
    source: SOURCE,
    source_id: sourceId([job.title, actual]),
    kind: 'bug',
    title: job.title,
    summary: actual,
    actual,
    occurred_at: text(job.row.occurred_at),
    tier: 'parse',
  });
  append(queuePath(job.opts.root), built);
  return built;
}

main();
