import { createHash } from 'node:crypto';

export const SOURCES = ['logs', 'bug-form', 'feature-form', 'ci', 'vuln', 'perf', 'replay', 'repo-issues'];
export const KINDS = ['bug', 'feature'];

const TEXT = ['occurred_at', 'raw_ref', 'expected', 'actual', 'desired', 'context'];
const OPTIONAL = ['tier', 'why_no_script'];

export function sourceId(parts) {
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

export function signal(fields) {
  const row = {
    source: fields.source,
    source_id: fields.source_id,
    kind: fields.kind,
    title: fields.title,
    greenfield: fields.greenfield === true,
  };
  for (const key of TEXT) row[key] = isString(fields[key]) ? fields[key] : '';
  for (const key of OPTIONAL) {
    if (isString(fields[key]) && fields[key] !== '') row[key] = fields[key];
  }
  row.fingerprint = fingerprintOf(row);
  return row;
}

export function problems(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['shape'];
  if (!SOURCES.includes(row.source)) return ['source'];
  if (!isString(row.source_id) || row.source_id === '') return ['source_id'];
  if (!KINDS.includes(row.kind)) return ['kind'];
  if (!isString(row.title) || row.title.trim() === '') return ['title'];
  if (row.greenfield !== undefined && typeof row.greenfield !== 'boolean') return ['greenfield'];
  const bad = TEXT.find((key) => row[key] !== undefined && !isString(row[key]));
  if (bad) return [bad];
  for (const key of OPTIONAL) {
    if (row[key] !== undefined && !isString(row[key])) return [key];
  }
  if (row.fingerprint !== undefined && !isString(row.fingerprint)) return ['fingerprint'];
  if (row.tier === 'ai-fallback' && (!isString(row.why_no_script) || row.why_no_script === '')) {
    return ['why_no_script'];
  }
  return [];
}

export function fingerprintOf(fields) {
  const title = normalizeTitle(fields.title || '');
  const parts = [fields.source, fields.source_id, title];
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

export function normalizeTitle(title) {
  return collapseSpaces(String(title).trim().toLowerCase());
}

function collapseSpaces(text) {
  return text.replace(/\s+/g, ' ');
}

function isString(value) {
  return typeof value === 'string';
}
