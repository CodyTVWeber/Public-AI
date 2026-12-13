#!/usr/bin/env node
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { userInfo } from 'node:os';
import { sections, bullets, plain, criteria, questions, blocking, designRows, field, title, numbered, block } from './draft-lib.mjs';
import { uiLines, strategyLines } from './request_testing.mjs';

const HELP = `Usage: draft-request.mjs <topic dir> [--attribution TEXT] [--agent NAME] [--user NAME] [--markdown]   (-h|--help)
Builds a request from <topic dir>/spec.md or brief.md, plus alignment.md and bug.md when present. Stdout JSON: {title, body, labels?}
  body        summary (max 5 lines), bug writeup when present, UI scope when the source touches a screen,
              numbered acceptance criteria, out of scope, open questions, design sources,
              Testing Strategy (only leaves the source supports; no None lines)
  labels      from an optional \`Labels: a, b\` line in alignment.md or brief.md
  attribution first body line. --attribution TEXT, else env REQUEST_ATTRIBUTION, else
              "🤖 _Posted by <agent> (AI) on behalf of @<user>_" (--agent default "an AI agent", --user default login name)
  --markdown  print the body only
Exit: 0 ok, 1 no title or no acceptance criteria, 2 usage, 3 missing source file or a (blocking) question open`;

const SUMMARY_MAX = 5;
const EXIT_PRECONDITION = 3;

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
  return { alignment: read('alignment.md'), spec: read('spec.md'), brief: read('brief.md'), bug: read('bug.md') };
}

function precondition(docs) {
  if (docs.spec === null && docs.brief === null) return 'spec.md or brief.md is required';
  const open = blocking([docs.alignment, docs.spec, docs.brief].filter(Boolean).map(sections));
  return open.length ? `blocking question open: ${open[0]}` : null;
}

function attribution(opts) {
  const text = opts.attribution ?? process.env.REQUEST_ATTRIBUTION;
  if (text) return text;
  const agent = opts.agent ?? 'an AI agent';
  return `🤖 _Posted by ${agent} (AI) on behalf of @${opts.user ?? userInfo().username}_`;
}

function partsOf(docs) {
  const align = sections(docs.alignment || '');
  const brief = sections(docs.brief || '');
  const spec = sections(docs.spec || docs.brief || '');
  const ac = criteria(spec['Acceptance criteria']);
  const task = align.Task?.length ? align.Task : brief.Task;
  const summary = plain(task).slice(0, SUMMARY_MAX);
  const text = [docs.alignment, docs.spec, docs.brief, docs.bug].filter(Boolean).join('\n');
  return { align, brief, spec, ac, summary, text };
}

function tail(parts) {
  return [
    ...block('Out of scope', bullets(parts.spec['Non-goals']).map((t) => `- ${t}`)),
    ...block('Open questions', questions([parts.align, parts.spec, parts.brief]).map((t) => `- ${t}`)),
    ...block('Design sources', designRows(parts.spec['Design sources'])),
    ...block('Testing Strategy', strategyLines(parts.text, parts.ac)),
  ];
}

function build(docs, opts) {
  const parts = partsOf(docs);
  const lines = [
    attribution(opts),
    '',
    ...block('Summary', parts.summary),
    ...bugBlock(docs.bug),
    ...uiLines(parts.text, parts.summary[0] || ''),
    ...block('Acceptance criteria', numbered(parts.ac)),
    ...tail(parts),
  ];
  const labels = labelList(field(docs.alignment || docs.brief || '', 'Labels'));
  const result = { title: title(docs.spec, docs.alignment, docs.brief), body: lines.join('\n').trimEnd() + '\n' };
  if (labels.length) result.labels = labels;
  return { result, acCount: parts.ac.length };
}

function labelList(raw) {
  return raw.split(',').map((l) => l.trim()).filter(Boolean);
}

function bugBlock(text) {
  if (!text) return [];
  const lines = text.trimEnd().split('\n');
  if (lines[0].startsWith('# ')) lines[0] = '## Bug';
  return [...lines, ''];
}

function fail(code, message) {
  process.stderr.write(`draft-request: ${message}\n`);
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
  if (why) fail(EXIT_PRECONDITION, why);
  const { result, acCount } = build(docs, opts);
  if (!result.title) fail(1, 'no title in spec.md, alignment.md, or brief.md');
  if (!acCount) fail(1, 'no acceptance criteria in spec.md or brief.md');
  console.log(opts.markdown ? result.body.trimEnd() : JSON.stringify(result));
}

main();
