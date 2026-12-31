#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readJsonInput } from './read-json-input.mjs';

export function advisoriesFromAudit(report, occurredAt = new Date().toISOString()) {
  const vulns = report?.vulnerabilities;
  if (!vulns || typeof vulns !== 'object' || Array.isArray(vulns)) return [];
  const rows = [];
  for (const [name, entry] of Object.entries(vulns)) {
    for (const row of rowsFromEntry(name, entry, occurredAt)) rows.push(row);
  }
  return rows;
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-npm-audit.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of advisoriesFromAudit(parseReport(argv))) {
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

function rowsFromEntry(name, entry, occurredAt) {
  if (!entry || typeof entry !== 'object') return [];
  const via = Array.isArray(entry.via) ? entry.via : [];
  const advisories = via.filter((item) => item && typeof item === 'object');
  if (advisories.length === 0) return [];
  return advisories.map((item) => advisoryRow({ name, item, entry, occurredAt }));
}

function advisoryRow({ name, item, entry, occurredAt }) {
  const id = String(item.url || item.source || item.title || name);
  const severity = String(item.severity || entry.severity || '');
  const title = String(item.title || severity || 'advisory');
  return {
    id,
    package: name,
    advisory: title,
    occurred_at: occurredAt,
  };
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
