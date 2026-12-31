#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { outdatedFromNpm } from './export-npm-outdated.mjs';
import { readJsonInput } from './read-json-input.mjs';

export function outdatedFromYarn(report, occurredAt = new Date().toISOString()) {
  return outdatedFromNpm(normalizeYarn(report), occurredAt);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-yarn-outdated.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of outdatedFromYarn(parseReport(argv))) {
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

function normalizeYarn(report) {
  if (!report || typeof report !== 'object') return {};
  if (Array.isArray(report)) return fromYarnTable(report);
  if (Array.isArray(report.data?.body)) return fromYarnTable(report.data.body);
  return report;
}

function fromYarnTable(rows) {
  const mapped = {};
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 3) continue;
    const name = text(row[0]);
    if (!name) continue;
    mapped[name] = { current: row[1], wanted: row[2], latest: row[3] || row[2] };
  }
  return mapped;
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
