#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { outdatedFromNpm } from './export-npm-outdated.mjs';
import { readJsonInput } from './read-json-input.mjs';

export function outdatedFromPnpm(report, occurredAt = new Date().toISOString()) {
  return outdatedFromNpm(normalizePnpm(report), occurredAt);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-pnpm-outdated.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of outdatedFromPnpm(parseReport(argv))) {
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

function normalizePnpm(report) {
  if (!report || typeof report !== 'object') return {};
  if (!Array.isArray(report)) return report;
  const mapped = {};
  for (const row of report) {
    if (!row || typeof row !== 'object') continue;
    const name = text(row.name) || text(row.package);
    if (!name) continue;
    mapped[name] = {
      current: row.current,
      wanted: row.wanted || row.latest,
      latest: row.latest,
    };
  }
  return mapped;
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
