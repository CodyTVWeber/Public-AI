#!/usr/bin/env node
import { runLookback } from './lib/lookback-run.mjs';
import { loadAdapter } from './adapters/load.mjs';
import { lookbackHelp, parseLookbackArgs } from './lib/lookback-args.mjs';
import { reportMarkdown } from './lib/findings.mjs';

function main() {
  const opts = parseLookbackArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(lookbackHelp());
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const out = runOrFail(opts);
  if (!out) process.exit(2);
  const text = opts.format === 'md' ? reportMarkdown(out.report) : `${JSON.stringify(out)}\n`;
  process.stdout.write(text);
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

main();
