#!/usr/bin/env node
import { runLookback } from './lib/lookback-run.mjs';
import { adapterNames, loadAdapter } from './adapters/load.mjs';

const HELP = `Usage: lookback.mjs [--source NAME]... [--dir DIR] [--fixtures] [--min N]
Sources: ${adapterNames().join(', ')}. Default: all sources.
Cadence and architecture: references/pipeline.md
Exit: 0 ok, 2 usage or unknown source`;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const out = runOrFail(opts);
  if (!out) process.exit(2);
  process.stdout.write(`${JSON.stringify(out)}\n`);
}

function runOrFail(opts) {
  try {
    for (const name of opts.sources) loadAdapter(name);
    return runLookback(opts);
  } catch (err) {
    process.stderr.write(`${err.message}\n`);
    return null;
  }
}

function parseArgs(argv) {
  const opts = { sources: [], min: 3, fixtures: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--fixtures') opts.fixtures = true;
    else if (arg === '--source' && argv[i + 1]) opts.sources.push(argv[++i]);
    else if (arg === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else if (arg === '--min' && argv[i + 1]) opts.min = Number(argv[++i]);
    else opts.bad = true;
  }
  return opts;
}

main();