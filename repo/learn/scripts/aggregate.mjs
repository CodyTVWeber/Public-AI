#!/usr/bin/env node
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { parseJson } from '../../../shared/parse-json.mjs';
import { buildClusters } from './lib/aggregate-lib.mjs';

const HELP = `Usage: aggregate.mjs [--min N] [FILE]
Opportunity JSONL in; cluster JSON on stdout. Default --min 3.
Exit: 0 ok, 2 usage`;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const text = readFileOrStdin(opts);
  const rows = text.split('\n').filter(Boolean).map((line) => parseJson(line));
  process.stdout.write(`${JSON.stringify(buildClusters(rows, opts.min))}\n`);
}

function parseArgs(argv) {
  const opts = { min: 3 };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--min' && argv[i + 1]) opts.min = Number(argv[++i]);
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

main();