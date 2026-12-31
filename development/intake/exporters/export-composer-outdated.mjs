#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readJsonInput } from './read-json-input.mjs';

export function outdatedFromComposer(report, occurredAt = new Date().toISOString()) {
  const list = listOf(report);
  return list.map((row) => outdatedRow(row, occurredAt)).filter(Boolean);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-composer-outdated.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of outdatedFromComposer(parseReport(argv))) {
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

function listOf(report) {
  if (Array.isArray(report)) return report;
  if (Array.isArray(report?.installed)) return report.installed;
  if (report && typeof report === 'object') return Object.values(report);
  return [];
}

function outdatedRow(row, occurredAt) {
  if (!row || typeof row !== 'object') return null;
  const name = text(row.name) || text(row.package);
  const current = text(row.version) || text(row.current);
  const wanted = text(row.latest) || text(row.latest_version) || text(row.wanted);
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
