#!/usr/bin/env node
import { parseFileArgs } from '../../../shared/parse-file-args.mjs';
import { parseJson } from '../../../shared/parse-json.mjs';
import { readFileOrStdin } from '../../../shared/read-file-or-stdin.mjs';
import { problems } from './lib/signal.mjs';

const HELP = 'Usage: check-signal.mjs [FILE]   (stdin when FILE is omitted)';

function main() {
  const opts = parseFileArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const row = parseJson(readFileOrStdin(opts));
  const found = problems(row);
  if (found.length) {
    process.stderr.write(`check-signal: ${found.join(',')}\n`);
    process.exit(1);
  }
  process.stdout.write('{"ok":true}\n');
}

main();
