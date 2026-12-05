#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = 'Usage: route-issue.mjs ISSUE.md';
const PLAN = { route: 'plan', flow: 'plan-implement-review', phases: ['plan', 'implement', 'review'] };
const ALIGN = { route: 'align', flow: 'align' };
const BLOCKED = { route: 'blocked' };
const FILLED = ['Expected behavior', 'Actual behavior', 'Desired behavior', 'Should happen', 'Did happen'];

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.file) process.exit(2);
  const blocks = sections(readFileSync(opts.file, 'utf8'));
  if (greenfield(blocks) && !mockOk(opts.file)) {
    process.stdout.write(`${JSON.stringify(BLOCKED)}\n`);
    process.exit(3);
  }
  const route = ready(blocks) ? PLAN : ALIGN;
  process.stdout.write(`${JSON.stringify(route)}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

function sections(text) {
  const out = {};
  let name = '';
  let buf = [];
  const flush = () => {
    if (name) out[name] = buf.join('\n').trim();
  };
  for (const line of text.split('\n')) {
    const heading = /^#{2,3} (.+)$/.exec(line);
    if (!heading) {
      buf.push(line);
      continue;
    }
    flush();
    name = heading[1];
    buf = [];
  }
  flush();
  return out;
}

function greenfield(blocks) {
  return /^[-*] greenfield: yes$/m.test(blocks.Source || '');
}

function ready(blocks) {
  if ((blocks.Recreate || '') !== 'possible') return false;
  if ((blocks.Gaps || '') !== 'none') return false;
  return FILLED.every((name) => (blocks[name] || '').trim() !== '');
}

function mockOk(issuePath) {
  const dir = issuePath.replace(/\.md$/, '');
  const checker = join(dirname(fileURLToPath(import.meta.url)), 'check-mock.mjs');
  const result = spawnSync(process.execPath, [checker, dir], { encoding: 'utf8' });
  return result.status === 0;
}

main();
