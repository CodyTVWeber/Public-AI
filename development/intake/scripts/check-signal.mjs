#!/usr/bin/env node
import { appendFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { fingerprintOf, problems } from './lib/signal.mjs';

const HELP = 'Usage: check-signal.mjs [FILE] [--seen FILE]   (stdin when FILE is omitted)';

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
  const row = parseJson(readFileOrStdin(opts));
  const found = problems(row);
  if (found.length) {
    process.stderr.write(`check-signal: ${found.join(',')}\n`);
    process.exit(1);
  }
  enforceSeen(opts, row);
  process.stdout.write('{"ok":true}\n');
}

function enforceSeen(opts, row) {
  if (!opts.seen) return;
  const fingerprint = row.fingerprint || fingerprintOf(row);
  if (seenHas(opts.seen, fingerprint)) {
    process.stderr.write('check-signal: fingerprint\n');
    process.exit(1);
  }
  appendSeen(opts.seen, fingerprint);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--seen' && argv[i + 1]) opts.seen = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

function seenHas(path, fingerprint) {
  if (!existsSync(path)) return false;
  return readFileSync(path, 'utf8').split('\n').includes(fingerprint);
}

function appendSeen(path, fingerprint) {
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, `${fingerprint}\n`);
}

main();
