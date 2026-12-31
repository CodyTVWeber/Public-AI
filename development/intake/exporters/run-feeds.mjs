#!/usr/bin/env node
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { findRoots } from './find-roots.mjs';

const HELP = 'Usage: run-feeds.mjs [--root DIR] [--roots LIST] [--feeds-dir DIR] [--pack-root DIR] [--install]\n';
const HERE = dirname(fileURLToPath(import.meta.url));
const JSON_FLAG = '--json';

export function runFeeds(job) {
  const repoRoot = job.root || '.';
  const pack = job.packRoot || join(HERE, '..');
  const feedsDir = job.feedsDir || join(repoRoot, '.ai', 'intake', 'feeds');
  mkdirSync(feedsDir, { recursive: true });
  const advisories = join(feedsDir, 'advisories.jsonl');
  const outdated = join(feedsDir, 'outdated.jsonl');
  writeFileSync(advisories, '');
  writeFileSync(outdated, '');
  const roots = findRoots(repoRoot, { roots: job.roots });
  for (const row of roots) {
    if (job.install) installFor(row);
    exportRoot({ row, pack, advisories, outdated, repoRoot });
  }
  return { roots, advisories, outdated, ran: roots.length > 0 };
}

function exportRoot(job) {
  const cwd = job.row.root === '.' ? job.repoRoot : join(job.repoRoot, job.row.root);
  const eco = job.row.ecosystem;
  if (eco === 'npm' || eco === 'pnpm' || eco === 'yarn') exportNode(eco, { ...job, cwd });
  else if (eco === 'pip' || eco === 'uv') exportPython(eco, { ...job, cwd });
  else if (eco === 'composer') exportComposer({ ...job, cwd });
}

function exportNode(ecosystem, paths) {
  appendExport({
    pack: paths.pack,
    name: 'export-npm-audit.mjs',
    input: runCapture(auditCommand(ecosystem), paths.cwd),
    outPath: paths.advisories,
    root: paths.row.root,
  });
  appendExport({
    pack: paths.pack,
    name: nodeOutdatedExporter(ecosystem),
    input: runCapture(outdatedCommand(ecosystem), paths.cwd) || '{}',
    outPath: paths.outdated,
    root: paths.row.root,
  });
}

function nodeOutdatedExporter(ecosystem) {
  if (ecosystem === 'pnpm') return 'export-pnpm-outdated.mjs';
  if (ecosystem === 'yarn') return 'export-yarn-outdated.mjs';
  return 'export-npm-outdated.mjs';
}

function exportPython(ecosystem, paths) {
  const cmd = ecosystem === 'uv'
    ? ['uv', 'pip', 'list', '--outdated', '--format', 'json']
    : ['pip', 'list', '--outdated', '--format=json'];
  const outJson = runCapture(cmd, paths.cwd);
  const exporter = ecosystem === 'uv' ? 'export-uv-outdated.mjs' : 'export-pip-outdated.mjs';
  appendExport({
    pack: paths.pack,
    name: exporter,
    input: outJson || '[]',
    outPath: paths.outdated,
    root: paths.row.root,
  });
}

function exportComposer(paths) {
  const auditJson = runCapture(['composer', 'audit', '--format=json'], paths.cwd);
  appendExport({
    pack: paths.pack,
    name: 'export-composer-audit.mjs',
    input: auditJson || '{}',
    outPath: paths.advisories,
    root: paths.row.root,
  });
  const outJson = runCapture(['composer', 'outdated', '--format=json'], paths.cwd);
  appendExport({
    pack: paths.pack,
    name: 'export-composer-outdated.mjs',
    input: outJson || '[]',
    outPath: paths.outdated,
    root: paths.row.root,
  });
}

function installFor(row) {
  const cwd = row.root === '.' ? '.' : row.root;
  if (row.ecosystem === 'pnpm') runCapture(['pnpm', 'install', '--frozen-lockfile'], cwd);
  else if (row.ecosystem === 'yarn') runCapture(['yarn', 'install', '--frozen-lockfile'], cwd);
  else if (row.ecosystem === 'npm') {
    const got = runCapture(['npm', 'ci'], cwd);
    if (!got) runCapture(['npm', 'install'], cwd);
  } else if (row.ecosystem === 'composer') {
    runCapture(['composer', 'install', '--no-interaction', '--no-progress'], cwd);
  }
}

function auditCommand(ecosystem) {
  if (ecosystem === 'pnpm') return ['pnpm', 'audit', JSON_FLAG];
  if (ecosystem === 'yarn') return ['yarn', 'npm', 'audit', JSON_FLAG];
  return ['npm', 'audit', JSON_FLAG];
}

function outdatedCommand(ecosystem) {
  if (ecosystem === 'pnpm') return ['pnpm', 'outdated', '--format', 'json'];
  if (ecosystem === 'yarn') return ['yarn', 'outdated', JSON_FLAG];
  return ['npm', 'outdated', JSON_FLAG];
}

function runCapture(command, cwd) {
  const [bin, ...args] = command;
  const got = spawnSync(bin, args, { encoding: 'utf8', cwd });
  if (got.error) return '';
  return got.stdout || '';
}

function appendExport(job) {
  const tool = join(job.pack, 'exporters', job.name);
  const got = spawnSync(process.execPath, [tool], { encoding: 'utf8', input: job.input || '' });
  const stamped = stampRoot(got.stdout || '', job.root);
  appendFileSync(job.outPath, stamped);
}

function stampRoot(text, root) {
  if (!text) return '';
  const lines = text.split('\n').filter(Boolean).map((line) => stampLine(line, root));
  return lines.length ? `${lines.join('\n')}\n` : '';
}

function stampLine(line, root) {
  try {
    const row = JSON.parse(line);
    if (row && typeof row === 'object' && !Array.isArray(row)) row.root = root;
    return JSON.stringify(row);
  } catch {
    return line;
  }
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  process.stdout.write(`${JSON.stringify(runFeeds(opts))}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--install') opts.install = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--roots' && argv[i + 1]) opts.roots = argv[++i];
    else if (arg === '--feeds-dir' && argv[i + 1]) opts.feedsDir = argv[++i];
    else if (arg === '--pack-root' && argv[i + 1]) opts.packRoot = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
