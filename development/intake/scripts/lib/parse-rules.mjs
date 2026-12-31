import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { text } from './jsonl.mjs';
import {
  bugFields,
  ciFields,
  cleanFields,
  depsFields,
  logFields,
  perfFields,
  vulnFields,
  vulnId,
} from './parse-fields.mjs';

export const SKIP = 'skip';
export const UNPARSED = 'unparsed';
export const ADMIT = 'admit';
export const FLAG_CONFIG = 'config';
export const FLAG_OUT = 'out';

export const RULES = {
  'bug-form': {
    help: 'Usage: intake-bug.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: bugVerdict,
    fields: bugFields,
  },
  ci: {
    help: 'Usage: intake-ci.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: ciVerdict,
    fields: ciFields,
  },
  logs: {
    help: 'Usage: intake-log.mjs [--config FILE] [--input FILE] [--out DIR] [--root DIR] [--cursor POS]',
    flags: [FLAG_CONFIG, FLAG_OUT],
    needsConfig: true,
    verdict: logVerdict,
    fields: logFields,
  },
  vuln: {
    help: 'Usage: intake-vuln.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: vulnVerdict,
    fields: vulnFields,
  },
  perf: {
    help: 'Usage: intake-perf.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: perfVerdict,
    fields: perfFields,
  },
  deps: {
    help: 'Usage: intake-deps.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: depsVerdict,
    fields: depsFields,
  },
  'clean-code': {
    help: 'Usage: intake-clean-code.mjs [--input FILE] [--root DIR] [--cursor POS]',
    verdict: cleanVerdict,
    fields: cleanFields,
  },
};

export function defaultLogConfig() {
  return join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'intake-logs', 'pattern.json');
}

function bugVerdict(row) {
  return text(row.title) && text(row.actual) ? ADMIT : UNPARSED;
}

function ciVerdict(row) {
  if (row.conclusion !== 'failure') return SKIP;
  return text(row.name) ? ADMIT : UNPARSED;
}

function logVerdict(row, job) {
  if (row.level !== job.config.level) return SKIP;
  if (typeof row.message !== 'string') return SKIP;
  if (!row.message.includes(job.config.message)) return SKIP;
  return ADMIT;
}

function vulnVerdict(row) {
  return vulnId(row) && text(row.package) ? ADMIT : UNPARSED;
}

function perfVerdict(row) {
  const value = numberOf(row.value ?? row.actual);
  const line = numberOf(row.line ?? row.baseline);
  if (value === null || line === null) return UNPARSED;
  if (!text(row.name) && !text(row.metric)) return UNPARSED;
  return value > line ? ADMIT : SKIP;
}

function depsVerdict(row) {
  const pkg = text(row.package) || text(row.name);
  const detail = text(row.wanted) || text(row.actual) || text(row.current);
  return pkg && detail ? ADMIT : UNPARSED;
}

function cleanVerdict(row) {
  const path = text(row.path) || text(row.file);
  const finding = text(row.finding) || text(row.rule) || text(row.actual);
  return path && finding ? ADMIT : UNPARSED;
}

function numberOf(value) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'string' || !value.trim()) return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}
