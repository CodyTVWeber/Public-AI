#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { problems, signal } from './lib/signal.mjs';

const HELP = 'Usage: write-issue.mjs --signal FILE --date YYYY-MM-DD --dir DIR';
const DATE = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
const SLUG_MAX = 40;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.signal || !DATE.test(opts.date || '') || !opts.dir) process.exit(2);
  const row = signal(parseJson(readFileSync(opts.signal, 'utf8')) || {});
  const found = problems(row);
  if (found.length) {
    process.stderr.write(`write-issue: ${found.join(',')}\n`);
    process.exit(1);
  }
  const path = issuePath(opts, row);
  if (existsSync(path)) process.exit(3);
  mkdirSync(opts.dir, { recursive: true });
  writeFileSync(path, body(opts.date, row));
  process.stdout.write(`${path}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--signal' && argv[i + 1]) opts.signal = argv[++i];
    else if (arg === '--date' && argv[i + 1]) opts.date = argv[++i];
    else if (arg === '--dir' && argv[i + 1]) opts.dir = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

function issuePath(opts, row) {
  return join(opts.dir, `${opts.date}-${row.source}-${slug(row.title)}.md`);
}

function slug(title) {
  const raw = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return raw.slice(0, SLUG_MAX).replace(/-$/, '') || 'issue';
}

function body(date, row) {
  return [heading(row), sourceBlock(date, row), behavior(row), steps(), close(row)].join('\n');
}

function heading(row) {
  return `# Issue: ${row.title}\n`;
}

function sourceBlock(date, row) {
  const greenfield = row.greenfield || row.kind === 'feature' ? 'yes' : 'no';
  return [
    `Date: ${date}`,
    '',
    '## Source',
    '',
    `- source: ${row.source}`,
    `- source_id: ${row.source_id}`,
    `- kind: ${row.kind}`,
    `- greenfield: ${greenfield}`,
    '',
  ].join('\n');
}

function behavior(row) {
  return [
    '## Expected behavior',
    '',
    row.expected,
    '',
    '## Actual behavior',
    '',
    row.actual,
    '',
    '## Desired behavior',
    '',
    row.desired,
    '',
  ].join('\n');
}

function steps() {
  return [
    '## Steps to reproduce',
    '',
    '### Should happen',
    '',
    '',
    '### Did happen',
    '',
    '',
  ].join('\n');
}

function close(row) {
  return [
    '## How it occurred',
    '',
    row.context,
    '',
    '## Recreate',
    '',
    'needs-context',
    '',
    '## Gaps',
    '',
    gaps(row),
    '',
  ].join('\n');
}

function gaps(row) {
  const names = ['expected', 'actual', 'desired'].filter((key) => row[key].trim() === '');
  names.push('steps');
  return names.join(', ');
}

main();
