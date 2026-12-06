#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { userInfo } from 'node:os';
import { sections, bullets, plain, criteria, questions, blocking, designRows, field, title, numbered, block } from './draft-lib.mjs';

const HELP = `Usage: draft-ticket.mjs <topic dir> [--attribution TEXT] [--agent NAME] [--user NAME] [--markdown]   (-h|--help)
Builds a ticket from <topic dir>/alignment.md, spec.md, and bug.md when present. Stdout JSON: {title, body, labels?}
  body        summary (max 5 lines), bug writeup when present, numbered acceptance criteria, out of scope, open questions, design sources
  labels      from an optional \`Labels: a, b\` line in alignment.md
  attribution first body line. --attribution TEXT, else env TICKET_ATTRIBUTION, else
              "🤖 _Posted by <agent> (AI) on behalf of @<user>_" (--agent default "an AI agent", --user default login name)
  --markdown  print the body only
Exit: 0 ok, 1 no title or no acceptance criteria, 2 usage, 3 missing file, Aligned: yes absent, or a (blocking) question open`;

const SUMMARY_MAX = 5;

function parseArgs(argv) {
  const opts = { dir: null, markdown: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--markdown') opts.markdown = true;
    else if (['--attribution', '--agent', '--user'].includes(a) && argv[i + 1] !== undefined) opts[a.slice(2)] = argv[++i];
    else if (!a.startsWith('-') && !opts.dir) opts.dir = a;
    else opts.bad = true;
  }
  return opts;
}

function load(dir) {
  const read = (n) => (existsSync(join(dir, n)) ? readFileSync(join(dir, n), 'utf8') : null);
  return { alignment: read('alignment.md'), spec: read('spec.md'), bug: read('bug.md') };
}

function precondition(docs) {
  if (docs.alignment === null || docs.spec === null) return 'alignment.md and spec.md are required';
  if (!/^Aligned: yes$/m.test(docs.alignment)) return 'Aligned: yes is missing in alignment.md';
  const open = blocking([sections(docs.alignment), sections(docs.spec)]);
  return open.length ? `blocking question open: ${open[0]}` : null;
}

function attribution(opts) {
  const text = opts.attribution ?? process.env.TICKET_ATTRIBUTION;
  if (text) return text;
  const agent = opts.agent ?? 'an AI agent';
  return `🤖 _Posted by ${agent} (AI) on behalf of @${opts.user ?? userInfo().username}_`;
}

function build(docs, opts) {
  const a = sections(docs.alignment);
  const s = sections(docs.spec);
  const ac = criteria(s['Acceptance criteria']);
  const summary = plain(a.Task).slice(0, SUMMARY_MAX);
  const lines = [
    attribution(opts),
    '',
    ...block('Summary', summary),
    ...bugBlock(docs.bug),
    ...block('Acceptance criteria', numbered(ac)),
    ...block('Out of scope', bullets(s['Non-goals']).map((t) => `- ${t}`)),
    ...block('Open questions', questions([a, s]).map((t) => `- ${t}`)),
    ...block('Design sources', designRows(s['Design sources'])),
  ];
  const labels = field(docs.alignment, 'Labels').split(',').map((l) => l.trim()).filter(Boolean);
  const result = { title: title(docs.spec, docs.alignment), body: lines.join('\n').trimEnd() + '\n' };
  if (labels.length) result.labels = labels;
  return { result, acCount: ac.length };
}

function bugBlock(text) {
  if (!text) return [];
  const lines = text.trimEnd().split('\n');
  if (lines[0].startsWith('# ')) lines[0] = '## Bug';
  return [...lines, ''];
}

function fail(code, message) {
  process.stderr.write(`draft-ticket: ${message}\n`);
  process.exit(code);
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) return console.log(HELP);
  if (opts.bad || !opts.dir) {
    process.stderr.write(HELP + '\n');
    process.exit(2);
  }
  const docs = load(opts.dir);
  const why = precondition(docs);
  if (why) fail(3, why);
  const { result, acCount } = build(docs, opts);
  if (!result.title) fail(1, 'no title in spec.md or alignment.md');
  if (!acCount) fail(1, 'no acceptance criteria in spec.md');
  console.log(opts.markdown ? result.body.trimEnd() : JSON.stringify(result));
}

main();
