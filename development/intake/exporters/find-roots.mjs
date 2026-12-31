#!/usr/bin/env node
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { detectEcosystem } from './detect-ecosystem.mjs';

const HELP = 'Usage: find-roots.mjs [--root DIR] [--roots LIST] [--json]\n';
const SKIP = new Set(['node_modules', 'vendor', '.venv', 'dist', '.git', '.public-ai-pack']);

export function findRoots(repoRoot = '.', opts = {}) {
  const base = resolve(repoRoot || '.');
  const limited = parseRootsList(opts.roots);
  if (limited) return limited.map((dir) => rootAt(base, dir)).filter(Boolean);
  const found = [];
  walk({ base, dir: base, found });
  return found;
}

export function needsSummary(rows) {
  let needs = { node: false, python: false, composer: false };
  for (const row of rows) needs = withNeed(needs, row.ecosystem);
  return needs;
}

function withNeed(needs, ecosystem) {
  return {
    node: needs.node || ecosystem === 'npm' || ecosystem === 'pnpm' || ecosystem === 'yarn',
    python: needs.python || ecosystem === 'pip' || ecosystem === 'uv',
    composer: needs.composer || ecosystem === 'composer',
  };
}

function walk(job) {
  const eco = detectEcosystem(job.dir);
  if (eco.ecosystem !== 'none') job.found.push(toRow(job));
  for (const name of readNames(job.dir)) {
    if (SKIP.has(name) || name.startsWith('.')) continue;
    const path = join(job.dir, name);
    if (!isDir(path)) continue;
    walk({ base: job.base, dir: path, found: job.found });
  }
}

function readNames(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return [];
  }
}

function rootAt(base, rel) {
  const dir = resolve(base, rel);
  if (!existsSync(dir) || !isDir(dir)) return null;
  const eco = detectEcosystem(dir);
  if (eco.ecosystem === 'none') return null;
  return toRow({ base, dir, ecosystem: eco.ecosystem });
}

function toRow(job) {
  const rel = relative(job.base, job.dir);
  return {
    ecosystem: job.ecosystem || detectEcosystem(job.dir).ecosystem,
    root: rel === '' ? '.' : rel.split(sep).join('/'),
  };
}

function parseRootsList(value) {
  if (!value) return null;
  if (Array.isArray(value)) return value.map((row) => String(row).trim()).filter(Boolean);
  return splitRoots(String(value));
}

function splitRoots(text) {
  return text
    .split(',')
    .map((row) => row.trim())
    .filter(Boolean);
}

function isDir(path) {
  try {
    return statSync(path).isDirectory();
  } catch {
    return false;
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const roots = findRoots(opts.root || '.', { roots: opts.roots });
  const payload = { roots, needs: needsSummary(roots) };
  if (opts.json) process.stdout.write(`${JSON.stringify(payload)}\n`);
  else for (const row of roots) process.stdout.write(`${row.ecosystem}\t${row.root}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--roots' && argv[i + 1]) opts.roots = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
