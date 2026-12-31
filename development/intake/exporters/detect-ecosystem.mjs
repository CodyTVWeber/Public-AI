#!/usr/bin/env node
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const HELP = 'Usage: detect-ecosystem.mjs [--root DIR] [--json]\n';

export function detectEcosystem(root = '.') {
  const base = root || '.';
  if (existsSync(join(base, 'pnpm-lock.yaml')) && existsSync(join(base, 'package.json'))) {
    return result('pnpm', base);
  }
  if (existsSync(join(base, 'yarn.lock')) && existsSync(join(base, 'package.json'))) {
    return result('yarn', base);
  }
  if (hasNpmLock(base) && existsSync(join(base, 'package.json'))) return result('npm', base);
  if (existsSync(join(base, 'uv.lock')) || existsSync(join(base, 'pyproject.toml'))) {
    return result('uv', base);
  }
  if (hasRequirements(base) || existsSync(join(base, 'Pipfile'))) return result('pip', base);
  if (existsSync(join(base, 'composer.lock')) || existsSync(join(base, 'composer.json'))) {
    return result('composer', base);
  }
  return result('none', base);
}

function hasNpmLock(base) {
  return existsSync(join(base, 'package-lock.json')) || existsSync(join(base, 'npm-shrinkwrap.json'));
}

function hasRequirements(base) {
  if (existsSync(join(base, 'requirements.txt'))) return true;
  try {
    return readdirSync(base).some((name) => /^requirements[^/]*\.txt$/i.test(name));
  } catch {
    return false;
  }
}

function result(ecosystem, root) {
  return { ecosystem, root };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    process.stdout.write(HELP);
    process.exit(0);
  }
  if (opts.bad) process.exit(2);
  const found = detectEcosystem(opts.root || '.');
  if (opts.json) process.stdout.write(`${JSON.stringify(found)}\n`);
  else process.stdout.write(`${found.ecosystem}\n`);
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (arg === '--json') opts.json = true;
    else if (arg === '--root' && argv[i + 1]) opts.root = argv[++i];
    else opts.bad = true;
  }
  return opts;
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
