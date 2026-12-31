#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { outdatedFromPip } from './export-pip-outdated.mjs';
import { readJsonInput } from './read-json-input.mjs';

export function outdatedFromUv(report, occurredAt = new Date().toISOString()) {
  return outdatedFromPip(normalizeUv(report), occurredAt);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-uv-outdated.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of outdatedFromUv(parseReport(argv))) {
    process.stdout.write(`${JSON.stringify(row)}\n`);
  }
}

function parseReport(argv) {
  try {
    return readJsonInput(argv, '[]');
  } catch {
    process.exit(2);
  }
}

function normalizeUv(report) {
  if (Array.isArray(report)) return report;
  if (report && Array.isArray(report.packages)) return report.packages;
  return [];
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
