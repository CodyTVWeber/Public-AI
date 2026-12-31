#!/usr/bin/env node
import { parseRow, runJsonl, text } from '../../scripts/lib/jsonl.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';

const HELP = 'Usage: intake-bug.mjs [--input FILE] [--root DIR] [--cursor POS]';
const SOURCE = 'bug-form';

function main() {
  runJsonl(process.argv.slice(2), { help: HELP, source: SOURCE, admit });
}

function admit(line, opts) {
  const row = parseRow(line.trim());
  if (!row) return null;
  const title = text(row.title);
  const actual = text(row.actual);
  if (!title || !actual) {
    writeUnparsed({ root: opts.root, source: SOURCE, item: row });
    return null;
  }
  const built = bugSignal({ row, title, actual });
  append(queuePath(opts.root), built);
  return built;
}

function bugSignal(parts) {
  return signal({
    source: SOURCE,
    source_id: sourceId([parts.title, parts.actual]),
    kind: 'bug',
    title: parts.title,
    summary: parts.actual,
    greenfield: parts.row.greenfield === true,
    expected: text(parts.row.expected),
    actual: parts.actual,
    desired: text(parts.row.desired),
    context: text(parts.row.steps),
    occurred_at: text(parts.row.occurred_at),
    tier: 'parse',
  });
}

main();
