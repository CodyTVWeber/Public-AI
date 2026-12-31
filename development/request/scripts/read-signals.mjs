#!/usr/bin/env node
import { queuePath, readQueue } from '../../intake/signal.mjs';

const HELP = 'Usage: read-signals.mjs [--root DIR] [--queue FILE]';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const path = opts.queue || queuePath(opts.root);
  process.stdout.write(`${JSON.stringify(readQueue(path))}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

main();
