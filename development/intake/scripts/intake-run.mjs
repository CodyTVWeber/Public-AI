#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, isAbsolute, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HELP = 'Usage: intake-run.mjs --config FILE [--root DIR] [--source NAME]';
const HERE = dirname(fileURLToPath(import.meta.url));
const PULL = join(HERE, 'intake-pull.mjs');
const CHECK = join(HERE, 'check-signal.mjs');
const FLAG_ROOT = '--root';
const FLAG_SOURCE = '--source';

export function runConfig(job) {
  const config = loadConfig(job.configPath);
  const root = job.root || config.root || '.';
  const sources = selected(config.sources || [], job.source);
  const results = [];
  for (const source of sources) results.push(runSource({ source, root, cwd: job.cwd }));
  return results;
}

function selected(sources, name) {
  if (!name) return sources;
  return sources.filter((row) => row.name === name);
}

function runSource(job) {
  const row = job.source;
  if (!text(row.name) || !Array.isArray(row.command) || row.command.length === 0) {
    return { name: row.name || '', ok: false, status: 2, error: 'shape' };
  }
  if (row.via === 'check-signal') return runViaCheck(job);
  return runViaPull(job);
}

function runViaPull(job) {
  const args = [PULL, FLAG_SOURCE, job.source.name, FLAG_ROOT, job.root, '--', ...job.source.command];
  return finish(job.source.name, spawnNode(args, job.cwd));
}

function runViaCheck(job) {
  const pulled = spawnCommand(job.source.command, job.cwd);
  if (pulled.status !== 0) return finish(job.source.name, pulled);
  const lines = linesOf(pulled.stdout);
  for (const line of lines) {
    const checked = spawnNode([CHECK, FLAG_ROOT, job.root], job.cwd, line);
    if (checked.status !== 0) return finish(job.source.name, checked);
  }
  return { name: job.source.name, ok: true, status: 0, count: lines.length };
}

function linesOf(stdout) {
  return String(stdout || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function finish(name, got) {
  return {
    name,
    ok: got.status === 0,
    status: got.status ?? 1,
    stdout: got.stdout || '',
    stderr: got.stderr || '',
  };
}

function spawnNode(args, cwd, input) {
  return spawnCommand([process.execPath, ...args], cwd, input);
}

function spawnCommand(command, cwd, input) {
  const [bin, ...rest] = command;
  return spawnSync(bin, rest, {
    encoding: 'utf8',
    cwd: cwd || process.cwd(),
    input: input || undefined,
  });
}

function loadConfig(path) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('config');
  if (!Array.isArray(raw.sources)) throw new Error('sources');
  return raw;
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.configPath) process.exit(2);
  const path = isAbsolute(opts.configPath) ? opts.configPath : resolve(opts.configPath);
  let results;
  try {
    results = runConfig({ configPath: path, root: opts.root, source: opts.source, cwd: process.cwd() });
  } catch {
    process.exit(3);
  }
  process.stdout.write(`${JSON.stringify({ ok: results.every((row) => row.ok), results })}\n`);
  if (results.some((row) => !row.ok)) process.exit(1);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--config' && argv[i + 1]) opts.configPath = argv[++i];
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else if (arg === '--source' && argv[i + 1]) opts.source = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
