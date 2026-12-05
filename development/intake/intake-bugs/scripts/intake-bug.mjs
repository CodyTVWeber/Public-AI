#!/usr/bin/env node
import { parseRow, runJsonl, text } from '../../scripts/lib/jsonl.mjs';
import { signal, sourceId } from '../../scripts/lib/signal.mjs';

const HELP = 'Usage: intake-bug.mjs [--input FILE]';

function main() {
  runJsonl(process.argv.slice(2), { help: HELP, admit });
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

main();
