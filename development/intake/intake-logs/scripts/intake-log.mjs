#!/usr/bin/env node
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { readInput } from '../../scripts/lib/read-input.mjs';
import { append, queuePath, signal, sourceId } from '../../signal.mjs';
import { writeUnparsed } from '../../scripts/lib/unparsed.mjs';

const HELP = 'Usage: intake-log.mjs [--config FILE] [--input FILE] [--out DIR] [--root DIR] [--cursor POS]';
const SOURCE = 'logs';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const config = loadConfig(opts.config ?? join(skillDir(), 'pattern.json'));
  runLines({ text: readInput(opts), config, outDir: opts.out, root: opts.root });
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--config' && argv[i + 1]) opts.config = argv[++i];
    else if (arg === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (arg === '--out' && argv[i + 1]) opts.out = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--cursor' && argv[i + 1]) opts.cursor = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function runLines(job) {
  for (const line of job.text.split('\n')) {
    const row = tryAdmit(line, job);
    if (!row) continue;
    emit(row, job);
  }
}

function tryAdmit(line, job) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const row = parseLogLine(trimmed);
  if (!row) {
    writeUnparsed({ root: job.root, source: SOURCE, item: trimmed });
    return null;
  }
  if (row.level !== job.config.level) return null;
  if (typeof row.message !== 'string' || !row.message.includes(job.config.message)) return null;
  return row;
}

function parseLogLine(trimmed) {
  return parseJsonOrNull(trimmed);
}

function parseJsonOrNull(trimmed) {
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function emit(row, job) {
  const message = row.message;
  const service = typeof row.service === 'string' ? row.service : '';
  const body = signal({
    source: SOURCE,
    source_id: sourceId([row.level, message, service]),
    kind: 'bug',
    title: service ? `${service}: ${message}` : message,
    summary: message,
    actual: message,
    context: `level=${row.level}\nservice=${service}`,
    raw_ref: `message~${job.config.message}`,
    tier: 'parse',
  });
  append(queuePath(job.root), body);
  process.stdout.write(`${JSON.stringify(body)}\n`);
  if (!job.outDir) return;
  mkdirSync(job.outDir, { recursive: true });
  writeFileSync(join(job.outDir, `signal-${body.payload.source_id}.json`), JSON.stringify(body));
}

function loadConfig(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function skillDir() {
  return join(dirname(fileURLToPath(import.meta.url)), '..');
}

main();
