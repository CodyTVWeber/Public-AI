#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { append, queuePath, signal, sourceId } from '../../../development/intake/signal.mjs';

const HELP = 'Usage: emit-retro.mjs [--input FILE] [--root DIR]';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  emitFindings(readBody(opts), opts);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function readBody(opts) {
  if (opts.input) return readFileSync(opts.input, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function emitFindings(text, opts) {
  const seen = new Set();
  for (const finding of findingsOf(parseReport(text))) emitOne({ finding, seen, opts });
}

function parseReport(text) {
  try {
    const row = JSON.parse(String(text || '').trim() || '{}');
    return row && typeof row === 'object' ? row : {};
  } catch {
    return {};
  }
}

function findingsOf(row) {
  if (Array.isArray(row.findings)) return row.findings;
  if (row.report && Array.isArray(row.report.findings)) return row.report.findings;
  return [];
}

function emitOne(job) {
  const key = text(job.finding.fingerprint) || text(job.finding.title);
  if (!key || job.seen.has(key)) return;
  job.seen.add(key);
  const title = titleOf(job.finding, key);
  const actual = actualOf(job.finding, title);
  const body = signal({
    source: 'retro',
    source_id: sourceId([key]),
    kind: 'chore',
    title,
    summary: actual,
    actual,
    tier: 'parse',
  });
  append(queuePath(job.opts.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
}

function titleOf(finding, key) {
  return text(finding.title) || text(finding.proposal) || key;
}

function actualOf(finding, title) {
  if (text(finding.excerpt)) return text(finding.excerpt);
  if (Array.isArray(finding.excerpts) && text(finding.excerpts[0])) return text(finding.excerpts[0]);
  return title;
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

main();
