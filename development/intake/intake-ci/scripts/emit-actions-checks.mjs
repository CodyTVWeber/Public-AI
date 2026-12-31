#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { readInput } from '../../scripts/lib/read-input.mjs';

const HELP = 'Usage: emit-actions-checks.mjs [--input FILE] [--root DIR]';
const DETECT = join(dirname(fileURLToPath(import.meta.url)), 'detect-checks.mjs');

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const input = normalize(readInput(opts));
  const args = [DETECT];
  if (opts.root) args.push('--root', opts.root);
  const got = spawnSync(process.execPath, args, { encoding: 'utf8', input });
  process.stdout.write(got.stdout || '');
  process.stderr.write(got.stderr || '');
  process.exit(got.status == null ? 1 : got.status);
}

function normalize(text) {
  return linesOf(text).map(toCheckRow).filter(Boolean).map(lineOf).join('');
}

function linesOf(text) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function lineOf(row) {
  return `${JSON.stringify(row)}\n`;
}

function toCheckRow(line) {
  const row = parseObject(line);
  if (!row) return null;
  if (row.name && (row.conclusion || typeof row.exit === 'number')) return row;
  return mappedName(row);
}

function parseObject(line) {
  try {
    const row = JSON.parse(line);
    return row && typeof row === 'object' ? row : null;
  } catch {
    return null;
  }
}

function mappedName(row) {
  if (!row.check_name && !row.job_name) return null;
  return {
    name: row.check_name || row.job_name,
    conclusion: row.conclusion || (row.exit === 0 ? 'success' : 'failure'),
    exit: row.exit,
    log_tail: row.log_tail || row.output || '',
    occurred_at: row.occurred_at,
  };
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

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
