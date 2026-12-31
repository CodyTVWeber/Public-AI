#!/usr/bin/env node
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { append, problems, queuePath, signal } from '../signal.mjs';

const HELP = 'Usage: check-signal.mjs [FILE] [--root DIR] [--queue FILE]   (stdin when FILE is omitted)';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  decide(opts);
}

function decide(opts) {
  const raw = parseJson(readFileOrStdin(opts));
  const found = problems(raw);
  if (found.length) {
    process.stderr.write(`check-signal: ${found.join(',')}\n`);
    process.exit(1);
  }
  const stored = append(opts.queue || queuePath(opts.root), signal(raw));
  if (!stored.ok) {
    process.stderr.write(`check-signal: ${stored.problems.join(',')}\n`);
    process.exit(1);
  }
  process.stdout.write('{"ok":true}\n');
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

main();
