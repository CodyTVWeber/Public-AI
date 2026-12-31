#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readJsonInput } from './read-json-input.mjs';

export function outdatedFromNpm(report, occurredAt = new Date().toISOString()) {
  if (!report || typeof report !== 'object' || Array.isArray(report)) return [];
  const rows = [];
  for (const [name, entry] of Object.entries(report)) {
    const row = outdatedRow({ name, entry, occurredAt });
    if (row) rows.push(row);
  }
  return rows;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-npm-outdated.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of outdatedFromNpm(parseReport(argv))) {
    process.stdout.write(`${JSON.stringify(row)}\n`);
  }
}

function parseReport(argv) {
  try {
    return readJsonInput(argv, '{}');
  } catch {
    process.exit(2);
  }
}

function outdatedRow({ name, entry, occurredAt }) {
  if (!entry || typeof entry !== 'object') return null;
  const current = text(entry.current);
  const wanted = text(entry.wanted) || text(entry.latest);
  if (!name || !wanted) return null;
  if (current && current === wanted) return null;
  return {
    package: name,
    current: current || '',
    wanted,
    occurred_at: occurredAt,
  };
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
