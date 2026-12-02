#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const HELP = 'Usage: intake-log.mjs [--config FILE] [--input FILE] [--out DIR]';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const config = loadConfig(opts.config ?? join(skillDir(), 'pattern.json'));
  runLines(readInput(opts), config, opts.out);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--config' && argv[i + 1]) opts.config = argv[++i];
    else if (a === '--input' && argv[i + 1]) opts.input = argv[++i];
    else if (a === '--out' && argv[i + 1]) opts.out = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

function runLines(text, config, outDir) {
  for (const line of text.split('\n')) {
    const row = tryAdmit(line, config);
    if (!row) continue;
    const ticket = ticketFrom(row, config);
    const spawn = spawnFrom(ticket);
    process.stdout.write(`${JSON.stringify({ ticket, spawn })}\n`);
    if (outDir) writeHandoff(outDir, { ticket, spawn });
  }
}

function tryAdmit(line, config) {
  const trimmed = line.trim();
  if (!trimmed) return null;
  const row = parseLogLine(trimmed);
  if (!row) return null;
  if (row.level !== config.level) return null;
  if (typeof row.message !== 'string' || !row.message.includes(config.message)) return null;
  return row;
}

function parseLogLine(trimmed) {
  try {
    return JSON.parse(trimmed);
  } catch {
    return null;
  }
}

function ticketFrom(row, config) {
  const level = row.level;
  const message = row.message;
  const service = row.service ?? '';
  const fp = fpHash({ level, message, service });
  const title = service ? `${service}: ${message}` : message;
  return {
    source: 'logs',
    kind: 'bug',
    source_id: fp,
    fingerprint: fp,
    title,
    body: `level=${level}\nservice=${service}\nmessage=${message}`,
    signals: [`level=${config.level}`, `message~${config.message}`],
  };
}

function spawnFrom(ticket) {
  return {
    flow: 'plan-implement-review',
    phases: ['plan', 'implement', 'review'],
    ticket,
  };
}

function writeHandoff(dir, bundle) {
  const fp = bundle.ticket.fingerprint;
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `ticket-${fp}.json`), JSON.stringify(bundle.ticket));
  writeFileSync(join(dir, `spawn-${fp}.json`), JSON.stringify(bundle.spawn));
}

function fpHash(fields) {
  const body = [fields.level, fields.message, fields.service].join('\n');
  return createHash('sha256').update(body).digest('hex');
}

function loadConfig(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function readInput(opts) {
  if (opts.input) return readFileSync(opts.input, 'utf8');
  try {
    return readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

function skillDir() {
  return join(dirname(fileURLToPath(import.meta.url)), '..');
}

main();