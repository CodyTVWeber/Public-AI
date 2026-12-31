#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseJson } from '../../../shared/parse-json.mjs';
import { problems, signal } from '../signal.mjs';

const TEMPLATE = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'plan', 'align', 'assets', 'templates', 'bug.md');
const BUG_GAPS = ['description', 'steps', 'expected', 'actual', 'impact', 'hypotheses', 'monitor', 'evidence'];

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
  const row = facts(signal(parseJson(readFileSync(opts.signal, 'utf8')) || {}));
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

function facts(row) {
  const payload = row.payload || {};
  return {
    ...row,
    source_id: payload.source_id || '',
    greenfield: payload.greenfield === true,
    expected: payload.expected || '',
    actual: payload.actual || '',
    desired: payload.desired || '',
    context: payload.context || '',
  };
}

function issuePath(opts, row) {
  return join(opts.dir, `${opts.date}-${row.source}-${slug(row.title)}.md`);
}

function slug(title) {
  const raw = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return raw.slice(0, SLUG_MAX).replace(/-$/, '') || 'issue';
}

function body(date, row) {
  if (row.kind === 'bug') return bugBody(date, row);
  return [heading(row), sourceBlock(date, row), behavior(row), steps(), close(row)].join('\n');
}

function bugBody(date, row) {
  const text = readFileSync(TEMPLATE, 'utf8');
  const values = bugValues(date, row);
  return Object.keys(values).reduce((out, key) => out.replaceAll(`{{${key}}}`, values[key]), text);
}

function bugValues(date, row) {
  return {
    TITLE: row.title,
    DATE: date,
    SOURCE: row.source,
    SOURCE_ID: row.source_id,
    GREENFIELD: row.greenfield || row.kind === 'feature' ? 'yes' : 'no',
    DESCRIPTION: row.desired,
    STEPS: row.context,
    EXPECTED: row.expected,
    ACTUAL: row.actual,
    IMPACT: '',
    HYPOTHESES: '',
    MONITOR: '',
    EVIDENCE_ROWS: '',
    RECREATE: 'needs-context',
    GAPS: bugGaps(row),
  };
}

function bugGaps(row) {
  const filled = {
    description: row.desired,
    steps: row.context,
    expected: row.expected,
    actual: row.actual,
    impact: '',
    hypotheses: '',
    monitor: '',
    evidence: '',
  };
  return BUG_GAPS.filter((key) => filled[key].trim() === '').join(', ');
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
