#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { readJsonInput } from './read-json-input.mjs';

export function advisoriesFromComposer(report, occurredAt = new Date().toISOString()) {
  if (!report || typeof report !== 'object') return [];
  if (Array.isArray(report.advisories)) return fromAdvisoryList(report.advisories, occurredAt);
  if (report.advisories && typeof report.advisories === 'object') {
    return fromAdvisoryMap(report.advisories, occurredAt);
  }
  return [];
}

function main() {
  const argv = process.argv.slice(2);
  if (argv.includes('-h') || argv.includes('--help')) {
    process.stdout.write('Usage: export-composer-audit.mjs [--input FILE]\n');
    process.exit(0);
  }
  for (const row of advisoriesFromComposer(parseReport(argv))) {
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

function fromAdvisoryMap(map, occurredAt) {
  const rows = [];
  for (const [name, list] of Object.entries(map)) {
    if (!Array.isArray(list)) continue;
    for (const item of list) {
      const row = advisoryRow(name, item, occurredAt);
      if (row) rows.push(row);
    }
  }
  return rows;
}

function fromAdvisoryList(list, occurredAt) {
  return list.map((item) => advisoryRow(pkgName(item), item, occurredAt)).filter(Boolean);
}

function advisoryRow(name, item, occurredAt) {
  if (!item || typeof item !== 'object') return null;
  const pkg = text(name) || pkgName(item);
  const id = text(item.link) || text(item.advisoryId) || text(item.cve) || text(item.title) || pkg;
  const title = text(item.title) || text(item.advisoryId) || 'advisory';
  if (!pkg || !id) return null;
  return {
    id,
    package: pkg,
    advisory: title,
    occurred_at: occurredAt,
  };
}

function pkgName(item) {
  return text(item?.packageName) || text(item?.package) || text(item?.name);
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '';
}

const entry = process.argv[1] && pathToFileURL(process.argv[1]).href;
if (import.meta.url === entry) main();
