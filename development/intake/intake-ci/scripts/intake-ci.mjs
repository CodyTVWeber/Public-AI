#!/usr/bin/env node
import { parseRow, runJsonl, text } from '../../scripts/lib/jsonl.mjs';
import { signal, sourceId } from '../../scripts/lib/signal.mjs';

const HELP = 'Usage: intake-ci.mjs [--input FILE]';
const FAILURE = 'failure';

function main() {
  runJsonl(process.argv.slice(2), { help: HELP, admit });
}

function admit(line) {
  const row = parseRow(line.trim());
  if (!row || row.conclusion !== FAILURE) return null;
  const title = text(row.name);
  if (!title) return null;
  const actual = text(row.log_tail);
  return signal({
    source: 'ci',
    source_id: sourceId([title, actual]),
    kind: 'bug',
    title,
    actual,
  });
}

main();
