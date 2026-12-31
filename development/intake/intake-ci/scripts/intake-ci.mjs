#!/usr/bin/env node
import { parseRow, runJsonl, text } from '../../scripts/lib/jsonl.mjs';
import { signal, sourceId } from '../../scripts/lib/signal.mjs';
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
  const actual = text(row.log_tail);
  return signal({
    source: SOURCE,
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    actual,
    occurred_at: text(row.occurred_at),
  });
}

main();
