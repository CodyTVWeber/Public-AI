#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { append, fingerprintOf, queuePath } from '../signal.mjs';
import { intakeRoot, writeUnparsed } from './lib/unparsed.mjs';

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
  const rows = [...parseLines(fromSpool.stdout, opts), ...parseLines(fromCmd.stdout, opts)];
  const fresh = rows.filter((row) => isFresh(row, cursor));
  if (fresh.length === 0) {
    if (hadSpool) clearSpool(opts);
    return;
  }
  for (const row of fresh) emitFresh(opts, row);
  writeCursor(opts, advancedCursor(cursor, fresh));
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
  if (!existsSync(path)) return emptyCursor();
  return parseCursor(readFileSync(path, 'utf8'));
}

function parseCursor(text) {
  return cursorFromText(text) || emptyCursor();
}

function cursorFromText(text) {
  try {
    return cursorFromRow(JSON.parse(text));
  } catch {
    return null;
  }
}

function cursorFromRow(row) {
  return {
    position: typeof row.position === TYPE_STRING ? row.position : '',
    seen: stringList(row.seen),
  };
}

function writeCursor(opts, cursor) {
  mkdirSync(join(intakeRoot(opts.root), 'cursor'), { recursive: true });
  writeFileSync(cursorPath(opts), `${JSON.stringify({ position: cursor.position, seen: cursor.seen })}\n`);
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

function parseLines(text, opts) {
  const rows = [];
  for (const line of String(text || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    const row = parseJsonLine(trimmed);
    if (row) rows.push(row);
    else writeUnparsed({ root: opts.root, source: opts.source, item: trimmed });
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

function isFresh(row, cursor) {
  const fp = rowFingerprint(row);
  if (cursor.seen.includes(fp)) return false;
  const ts = timestampOf(row);
  if (!ts) return true;
  if (!cursor.position) return true;
  return ts >= cursor.position;
}

function advancedCursor(cursor, fresh) {
  const seen = [...cursor.seen];
  let position = cursor.position;
  for (const row of fresh) {
    const fp = rowFingerprint(row);
    if (!seen.includes(fp)) seen.push(fp);
    const ts = timestampOf(row);
    if (ts > position) position = ts;
  }
  return { position, seen };
}

function rowFingerprint(row) {
  if (typeof row.fingerprint === TYPE_STRING && row.fingerprint !== '') return row.fingerprint;
  return fingerprintOf(row);
}

function timestampOf(row) {
  if (typeof row.occurred_at === TYPE_STRING && row.occurred_at !== '') return row.occurred_at;
  const nested = row.payload && row.payload.occurred_at;
  return typeof nested === TYPE_STRING ? nested : '';
}

function stringList(value) {
  if (!Array.isArray(value)) return [];
  return value.filter((item) => typeof item === TYPE_STRING);
}

function emptyCursor() {
  return { position: '', seen: [] };
}

main();
