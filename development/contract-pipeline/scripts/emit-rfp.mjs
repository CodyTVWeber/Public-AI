#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { readFileSync } from 'node:fs';
import { append, queuePath, signal, sourceId } from '../../intake/signal.mjs';

const HELP = `Usage: emit-rfp.mjs <RFP.txt> [--root DIR] [--queue FILE] [--title TEXT]
Admit one RFP as a signal on .ai/intake/signals.jsonl. Full chain starts at request.
Stdout: one JSON signal. Exit 0 ok, 1 gate failed, 2 usage, 3 bad input.`;

const SOURCE = 'rfp';
const EXIT = { OK: 0, FAIL: 1, USAGE: 2, INPUT: 3 };
const SUMMARY_MAX = 200;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(EXIT.OK);
  }
  if (opts.bad || !opts.file) {
    process.stderr.write(`${HELP}\n`);
    process.exit(EXIT.USAGE);
  }
  process.exit(emit(opts));
}

function emit(opts) {
  const body = readBody(opts.file);
  if (body === null) return inputFail(`missing file ${opts.file}`);
  if (!String(body).trim()) return inputFail('empty RFP');
  const built = rfpSignal(opts, body);
  if (!built.title) return fail('empty title');
  return store(opts, built);
}

function store(opts, built) {
  const stored = append(opts.queue || queuePath(opts.root), built);
  if (!stored.ok) return fail(stored.problems.join(','));
  process.stdout.write(`${JSON.stringify(stored.row)}\n`);
  return EXIT.OK;
}

function rfpSignal(opts, body) {
  const path = resolve(opts.file);
  const digest = hashText(body);
  return signal({
    source: SOURCE,
    source_id: sourceId([path, digest]),
    kind: 'feature',
    title: (opts.title || titleOf(path, body)).trim(),
    summary: firstLine(body) || 'RFP received',
    refs: [path],
    raw_ref: path,
    desired: 'Build the contract package from this RFP',
    context: `sha256=${digest}`,
    greenfield: true,
    tier: 'parse',
  });
}

function titleOf(path, body) {
  const heading = String(body).match(/^#\s+(.+)$/m);
  if (heading) return heading[1].trim();
  return basename(path).replace(/\.[^.]+$/, '') || basename(path);
}

function firstLine(body) {
  for (const line of String(body).split('\n')) {
    const text = line.trim();
    if (text && !text.startsWith('#')) return text.slice(0, SUMMARY_MAX);
  }
  return '';
}

function hashText(value) {
  return createHash('sha256').update(value).digest('hex');
}

function readBody(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function inputFail(message) {
  process.stderr.write(`emit-rfp: ${message}\n`);
  return EXIT.INPUT;
}

function fail(message) {
  process.stderr.write(`emit-rfp: ${message}\n`);
  return EXIT.FAIL;
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (arg === '--title' && argv[i + 1]) opts.title = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

main();
