#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseFileArgs } from '../../../shared/parse-file-args.mjs';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = 'Usage: route-issue.mjs ISSUE.md';
const PLAN = { route: 'plan', flow: 'plan-implement-review', phases: ['plan', 'implement', 'review'] };
const ALIGN = { route: 'align', flow: 'align' };
const FILLED = ['Expected behavior', 'Actual behavior', 'Desired behavior', 'Should happen', 'Did happen'];
const ALIGN_SCRIPTS = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'plan', 'align', 'scripts');

function main() {
  const opts = parseFileArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.file) process.exit(2);
  const blocks = sections(readFileSync(opts.file, 'utf8'));
  const route = ready(blocks, opts.file) ? PLAN : ALIGN;
  process.stdout.write(`${JSON.stringify(route)}\n`);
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

function ready(blocks, file) {
  if (greenfield(blocks) && !mockOk(file)) return false;
  if (kindOf(blocks) === 'bug') return bugReady(file);
  if ((blocks.Recreate || '') !== 'possible') return false;
  if ((blocks.Gaps || '') !== 'none') return false;
  return FILLED.every((name) => (blocks[name] || '').trim() !== '');
}

function greenfield(blocks) {
  return /^[-*] greenfield: yes$/m.test(blocks.Source || '');
}

function kindOf(blocks) {
  const hit = /^[-*] kind: (\S+)$/m.exec(blocks.Source || '');
  return hit ? hit[1] : '';
}

function bugReady(file) {
  const checker = join(ALIGN_SCRIPTS, 'check-bug-writeup.sh');
  const result = spawnSync('bash', [checker, file, '--ready'], { encoding: 'utf8' });
  return result.status === 0;
}

function mockOk(issuePath) {
  const dir = issuePath.replace(/\.md$/, '');
  const checker = join(ALIGN_SCRIPTS, 'check-mock.mjs');
  const result = spawnSync(process.execPath, [checker, dir], { encoding: 'utf8' });
  return result.status === 0;
}

main();
