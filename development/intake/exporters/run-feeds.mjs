#!/usr/bin/env node
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { detectEcosystem } from './detect-ecosystem.mjs';

const HELP = 'Usage: run-feeds.mjs [--root DIR] [--feeds-dir DIR] [--pack-root DIR]\n';
const HERE = dirname(fileURLToPath(import.meta.url));

export function runFeeds(job) {
  const root = job.root || '.';
  const pack = job.packRoot || join(HERE, '..');
  const feedsDir = job.feedsDir || join(root, '.ai', 'intake', 'feeds');
  mkdirSync(feedsDir, { recursive: true });
  const eco = detectEcosystem(root);
  const advisories = join(feedsDir, 'advisories.jsonl');
  const outdated = join(feedsDir, 'outdated.jsonl');
  writeFileSync(advisories, '');
  writeFileSync(outdated, '');
  if (eco.ecosystem === 'none') return { ...eco, advisories, outdated, ran: false };
  exportFor(eco.ecosystem, { root, pack, advisories, outdated });
  return { ...eco, advisories, outdated, ran: true };
}

function exportFor(ecosystem, paths) {
  if (ecosystem === 'npm' || ecosystem === 'pnpm' || ecosystem === 'yarn') {
    exportNode(ecosystem, paths);
    return;
  }
  if (ecosystem === 'pip' || ecosystem === 'uv') exportPython(ecosystem, paths);
}

function exportNode(ecosystem, paths) {
  const auditJson = runCapture(auditCommand(ecosystem), paths.root);
  writeExport({ pack: paths.pack, name: 'export-npm-audit.mjs', input: auditJson, outPath: paths.advisories });
  const outJson = runCapture(outdatedCommand(ecosystem), paths.root);
  const exporter = ecosystem === 'pnpm'
    ? 'export-pnpm-outdated.mjs'
    : ecosystem === 'yarn'
      ? 'export-yarn-outdated.mjs'
      : 'export-npm-outdated.mjs';
  writeExport({ pack: paths.pack, name: exporter, input: outJson || '{}', outPath: paths.outdated });
}

function exportPython(ecosystem, paths) {
  const cmd = ecosystem === 'uv'
    ? ['uv', 'pip', 'list', '--outdated', '--format', 'json']
    : ['pip', 'list', '--outdated', '--format=json'];
  const outJson = runCapture(cmd, paths.root);
  const exporter = ecosystem === 'uv' ? 'export-uv-outdated.mjs' : 'export-pip-outdated.mjs';
  writeExport({ pack: paths.pack, name: exporter, input: outJson || '[]', outPath: paths.outdated });
}

function auditCommand(ecosystem) {
  if (ecosystem === 'pnpm') return ['pnpm', 'audit', '--json'];
  if (ecosystem === 'yarn') return ['yarn', 'npm', 'audit', '--json'];
  return ['npm', 'audit', '--json'];
}

function outdatedCommand(ecosystem) {
  if (ecosystem === 'pnpm') return ['pnpm', 'outdated', '--format', 'json'];
  if (ecosystem === 'yarn') return ['yarn', 'outdated', '--json'];
  return ['npm', 'outdated', '--json'];
}

function runCapture(command, cwd) {
  const [bin, ...args] = command;
  const got = spawnSync(bin, args, { encoding: 'utf8', cwd });
  if (got.error) return '';
  return got.stdout || '';
}

function writeExport(job) {
  const tool = join(job.pack, 'exporters', job.name);
  const got = spawnSync(process.execPath, [tool], { encoding: 'utf8', input: job.input || '' });
  writeFileSync(job.outPath, got.stdout || '');
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const result = runFeeds(opts);
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--feeds-dir' && argv[i + 1]) opts.feedsDir = argv[++i];
    else if (arg === '--pack-root' && argv[i + 1]) opts.packRoot = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
