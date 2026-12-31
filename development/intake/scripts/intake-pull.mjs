#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { append, queuePath } from '../signal.mjs';
import { intakeRoot } from './lib/unparsed.mjs';

const HELP = 'Usage: intake-pull.mjs --source NAME [--root DIR] -- <command>...';
const TYPE_STRING = 'string';

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.source || opts.command.length === 0) process.exit(2);
  runPull(opts);
}

function runPull(opts) {
  const cursor = readCursor(opts);
  const hadSpool = spoolHasData(opts);
  const fromSpool = drainSpool(opts);
  const fromCmd = runCommand(opts, { cursor: cursor.position });
  if (fromSpool.status !== 0 || fromCmd.status !== 0) process.exit(fromSpool.status || fromCmd.status);
  const rows = [...parseLines(fromSpool.stdout), ...parseLines(fromCmd.stdout)];
  const fresh = rows.filter((row) => isNewer(positionOf(row), cursor.position));
  if (fresh.length === 0) {
    if (hadSpool) clearSpool(opts);
    return;
  }
  for (const row of fresh) emitFresh(opts, row);
  writeCursor(opts, latestPosition(fresh, cursor.position));
  clearSpool(opts);
}

function emitFresh(opts, row) {
  append(queuePath(opts.root), row);
  process.stdout.write(`${JSON.stringify(row)}\n`);
}

function drainSpool(opts) {
  if (!spoolHasData(opts)) return { status: 0, stdout: '' };
  return runCommand(opts, { input: spoolPath(opts) });
}

function spoolHasData(opts) {
  const path = spoolPath(opts);
  return existsSync(path) && readFileSync(path, 'utf8').trim() !== '';
}

function runCommand(opts, extra) {
  const args = [...opts.command];
  if (extra.input) args.push('--input', extra.input);
  if (extra.cursor) args.push('--cursor', extra.cursor);
  if (opts.root) args.push('--root', opts.root);
  const [bin, ...rest] = args;
  return spawnSync(bin, rest, {
    encoding: 'utf8',
    env: { ...process.env, INTAKE_CURSOR: extra.cursor || '' },
  });
}

function parseArgs(argv) {
  const opts = { command: [] };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--source' && argv[i + 1]) opts.source = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--') {
      opts.command = argv.slice(i + 1);
      break;
    } else opts.bad = true;
  }
  return opts;
}

function readCursor(opts) {
  const path = cursorPath(opts);
  if (!existsSync(path)) return { position: '' };
  return parseCursor(readFileSync(path, 'utf8'));
}

function parseCursor(text) {
  try {
    const row = JSON.parse(text);
    return { position: typeof row.position === TYPE_STRING ? row.position : '' };
  } catch {
    return { position: '' };
  }
}

function writeCursor(opts, position) {
  mkdirSync(join(intakeRoot(opts.root), 'cursor'), { recursive: true });
  writeFileSync(cursorPath(opts), `${JSON.stringify({ position })}\n`);
}

function clearSpool(opts) {
  const path = spoolPath(opts);
  if (existsSync(path)) writeFileSync(path, '');
}

function cursorPath(opts) {
  return join(intakeRoot(opts.root), 'cursor', `${opts.source}.json`);
}

function spoolPath(opts) {
  return join(intakeRoot(opts.root), 'spool', `${opts.source}.jsonl`);
}

function parseLines(text) {
  const rows = [];
  for (const line of String(text || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const row = parseJsonLine(trimmed);
    if (row) rows.push(row);
  }
  return rows;
}

function parseJsonLine(line) {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function latestPosition(rows, fallback) {
  return rows.reduce((best, row) => {
    const pos = positionOf(row);
    return pos > best ? pos : best;
  }, fallback || '');
}

function positionOf(row) {
  if (typeof row.occurred_at === TYPE_STRING && row.occurred_at !== '') return row.occurred_at;
  if (typeof row.source_id === TYPE_STRING && row.source_id !== '') return row.source_id;
  return row.payload && typeof row.payload.source_id === TYPE_STRING ? row.payload.source_id : '';
}

function isNewer(position, cursor) {
  if (!cursor) return position !== '';
  return position > cursor;
}

main();
