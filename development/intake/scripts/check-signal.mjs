#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseFileArgs } from '../../../shared/parse-file-args.mjs';
import { problems } from './lib/signal.mjs';

const HELP = 'Usage: check-signal.mjs [FILE]   (stdin when FILE is omitted)';

function main() {
  const opts = parseFileArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const row = parseJson(readInput(opts));
  const found = problems(row);
  if (found.length) {
    process.stderr.write(`check-signal: ${found.join(',')}\n`);
    process.exit(1);
  }
  process.stdout.write('{"ok":true}\n');
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function readInput(opts) {
  if (opts.file) return readFileSync(opts.file, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

main();
