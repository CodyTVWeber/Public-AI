#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { append, queuePath, signal, sourceId } from '../../../intake/signal.mjs';

const HELP = `Usage: emit-cards.mjs <bet.md> [--root DIR] [--queue FILE]
Parse confirmed discover Draft cards into admitted signals on .ai/intake/signals.jsonl.
Stdout: one JSON signal per card. Exit 0 ok, 1 gate failed, 2 usage.`;

const SOURCE = 'discover';
const EXIT = { OK: 0, FAIL: 1, USAGE: 2 };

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
  if (body === null) return missingFile(opts.file);
  const err = gate(body);
  if (err) return fail(err);
  return writeCards({ opts, body, cards: draftCards(body) });
}

function gate(body) {
  const who = lineValue(body, 'Confirmed by');
  if (!who || who === 'none') return 'Confirmed by: names nobody';
  if (!draftCards(body).length) return 'no Draft cards';
  return '';
}

function writeCards(job) {
  const path = job.opts.queue || queuePath(job.opts.root);
  const bet = resolve(job.opts.file);
  for (const card of job.cards) {
    const stored = append(path, cardSignal({ card, bet, body: job.body }));
    if (!stored.ok) return fail(stored.problems.join(','));
    process.stdout.write(`${JSON.stringify(stored.row)}\n`);
  }
  return EXIT.OK;
}

function cardSignal(parts) {
  return signal({
    source: SOURCE,
    source_id: sourceId([parts.bet, parts.card.title, parts.card.summary]),
    kind: 'feature',
    title: parts.card.title,
    summary: parts.card.summary,
    refs: [parts.bet],
    desired: lineValue(parts.body, 'Bet'),
    context: lineValue(parts.body, 'Kill if'),
    raw_ref: parts.bet,
    tier: 'parse',
  });
}

function draftCards(body) {
  return sectionLines(body, 'Draft cards').map(cardFromBullet).filter(Boolean);
}

function cardFromBullet(line) {
  const match = line.match(/^- (.+)$/);
  if (!match) return null;
  const text = match[1].trim();
  if (!text) return null;
  const idx = text.indexOf(':');
  if (idx < 0) return { title: text, summary: text };
  const title = text.slice(0, idx).trim();
  if (!title) return null;
  return { title, summary: text.slice(idx + 1).trim() || title };
}

function sectionLines(body, heading) {
  const lines = [];
  let inSection = false;
  for (const line of String(body).split('\n')) {
    if (/^## /.test(line)) {
      inSection = line === `## ${heading}`;
      continue;
    }
    if (inSection && line.trim()) lines.push(line);
  }
  return lines;
}

function lineValue(body, label) {
  const match = String(body).match(new RegExp(`^${escapeReg(label)}:\\s*(.*)$`, 'm'));
  return match ? match[1].trim() : '';
}

function escapeReg(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function readBody(file) {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

function missingFile(file) {
  process.stderr.write(`emit-cards: missing file ${file}\n`);
  return EXIT.USAGE;
}

function fail(message) {
  process.stderr.write(`emit-cards: ${message}\n`);
  return EXIT.FAIL;
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--queue' && argv[i + 1]) opts.queue = argv[++i];
    else if (!arg.startsWith('-') && !opts.file) opts.file = arg;
    else opts.bad = true;
  }
  return opts;
}

main();
