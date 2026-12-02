#!/usr/bin/env node
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const HELP = 'Usage: check-mock.mjs DIR';
const FILES = ['index.html', 'app.css', 'app.js'];
const MAX_LINES = 80;

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(HELP);
    process.exit(0);
  }
  if (opts.bad || !opts.dir) process.exit(2);
  const reason = problem(opts.dir);
  if (reason) {
    process.stderr.write(`check-mock: ${reason}\n`);
    process.exit(1);
  }
  process.stdout.write('{"ok":true}\n');
}

function parseArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') opts.help = true;
    else if (!arg.startsWith('-') && !opts.dir) opts.dir = arg;
    else opts.bad = true;
  }
  return opts;
}

function problem(dir) {
  const names = listed(dir);
  if (!names) return 'missing';
  if (!sameSet(names, FILES)) return 'files';
  const html = readFileSync(join(dir, 'index.html'), 'utf8');
  if (!html.includes('href="app.css"') || !html.includes('src="app.js"')) return 'links';
  if (/<style/i.test(html)) return 'style';
  const scripts = html.match(/<script/gi) || [];
  if (scripts.length !== 1) return 'script';
  const long = FILES.find((name) => lines(readFileSync(join(dir, name), 'utf8')) > MAX_LINES);
  return long ? 'lines' : '';
}

function listed(dir) {
  try {
    return readdirSync(dir);
  } catch {
    return null;
  }
}

function sameSet(got, want) {
  if (got.length !== want.length) return false;
  return want.every((name) => got.includes(name));
}

function lines(text) {
  const parts = text.split('\n');
  if (parts[parts.length - 1] === '') parts.pop();
  return parts.length;
}

main();
