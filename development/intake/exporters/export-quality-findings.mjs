#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readJsonInput } from './read-json-input.mjs';

export function cleanRowsFromQuality(report) {
  const findings = Array.isArray(report?.findings) ? report.findings : [];
  return findings.map((row) => qualityRow(row)).filter(Boolean);
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-quality-findings.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of cleanRowsFromQuality(parseReport(argv))) {
    process.stdout.write(`${JSON.stringify(row)}\n`);
  }
}

function parseReport(argv) {
  try {
    return readJsonInput(argv, '{"findings":[]}');
  } catch {
    process.exit(2);
  }
}

function qualityRow(row) {
  if (!row || typeof row !== 'object') return null;
  const path = text(row.file) || text(row.path) || text(row.filePath);
  const rule = text(row.rule) || text(row.ruleId);
  const finding = text(row.message) || text(row.finding) || rule;
  if (!path || !finding) return null;
  return {
    path,
    finding,
    rule: rule || finding,
  };
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
