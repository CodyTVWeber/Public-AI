import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';

export function sourceId(parts) {
  return hashText(parts.join('\n'));
}

export function queuePath(root) {
  return join(root || '.', '.ai', 'intake', 'signals.jsonl');
}

export function signal(fields) {
  const payload = payloadOf(fields);
  const created = firstText(fields.created, fields.occurred_at, payload.occurred_at, stamp());
  const row = baseRow(fields, payload, created);
  row.fingerprint = fingerprintOf(row);
  row.id = row.fingerprint;
  return row;
}

export function validate(row) {
  if (!isObject(row)) return ['shape'];
  if (!text(row.source)) return ['source'];
  if (!KINDS.includes(row.kind)) return ['kind'];
  if (!text(row.title)) return ['title'];
  if (!TIERS.includes(row.tier)) return ['tier'];
  if (!isString(row.summary) || !isString(row.created) || !isString(row.updated)) return ['shape'];
  if (!Array.isArray(row.refs) || row.refs.some((item) => !isString(item))) return ['refs'];
  if (!isObject(row.payload)) return ['payload'];
  if (!text(row.payload[SOURCE_ID])) return [SOURCE_ID];
  if (row.fingerprint !== undefined && !isString(row.fingerprint)) return ['fingerprint'];
  if (row.tier === 'ai' && !text(row.payload.why_no_script)) return ['why_no_script'];
  return [];
}

export function problems(row) {
  if (!isObject(row)) return ['shape'];
  if (row.payload && row.tier) return validate(row);
  return validate(signal(row));
}

export function append(path, incoming) {
  const row = signal(incoming || {});
  const found = validate(row);
  if (found.length) return { ok: false, problems: found };
  return store(path, row);
}

export function readQueue(path) {
  if (!existsSync(path)) return [];
  return parseLines(readFileSync(path, 'utf8'));
}

export function fingerprintOf(fields) {
  const nested = fields.payload && fields.payload[SOURCE_ID];
  const sourceIdValue = text(nested) || text(fields[SOURCE_ID]);
  return hashText([fields.source, sourceIdValue, normalizeTitle(fields.title || '')].join('\n'));
}

export function normalizeTitle(title) {
  return collapseSpaces(String(title).trim().toLowerCase());
}

function store(path, row) {
  const lines = readQueue(path);
  const idx = lines.findIndex((item) => item.fingerprint === row.fingerprint);
  const stored = idx >= 0 ? withCreated(row, lines[idx].created) : row;
  writeQueue(path, idx >= 0 ? replaceAt(lines, idx, stored) : lines.concat(stored));
  return { ok: true, fingerprint: stored.fingerprint, updated: idx >= 0, row: stored };
}

function withCreated(row, created) {
  return { ...row, created: created || row.created };
}

function replaceAt(lines, idx, row) {
  return lines.map((item, at) => (at === idx ? row : item));
}

function writeQueue(path, lines) {
  mkdirSync(dirname(path), { recursive: true });
  const body = lines.map((item) => JSON.stringify(item)).join('\n');
  writeFileSync(path, body ? `${body}\n` : '');
}

function parseLines(body) {
  const rows = [];
  for (const line of String(body || '').split('\n')) {
    const row = parseLine(line.trim());
    if (row) rows.push(row);
  }
  return rows;
}

function parseLine(line) {
  if (!line) return null;
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

function baseRow(fields, payload, created) {
  return {
    source: text(fields.source),
    kind: fields.kind,
    title: text(fields.title),
    summary: firstText(fields.summary, fields.actual, payload.actual, fields.title),
    refs: refsOf(fields, payload),
    created,
    updated: firstText(fields.updated, created),
    payload,
    tier: tierOf(fields.tier),
  };
}

function payloadOf(fields) {
  const src = isObject(fields.payload) ? fields.payload : {};
  const payload = { [SOURCE_ID]: firstText(src[SOURCE_ID], fields[SOURCE_ID]) };
  for (const key of PAYLOAD_TEXT) {
    if (key === SOURCE_ID) continue;
    const value = firstText(src[key], fields[key]);
    if (value) payload[key] = value;
  }
  if (src.greenfield === true || fields.greenfield === true) payload.greenfield = true;
  return payload;
}

function refsOf(fields, payload) {
  if (Array.isArray(fields.refs)) return fields.refs.filter((item) => isString(item) && item !== '');
  const raw = firstText(fields.raw_ref, payload.raw_ref);
  return raw ? [raw] : [];
}

function tierOf(tier) {
  if (tier === 'ai-fallback') return 'ai';
  if (TIERS.includes(tier)) return tier;
  return 'parse';
}

function firstText(...values) {
  for (const value of values) {
    const got = text(value);
    if (got) return got;
  }
  return '';
}

function hashText(value) {
  return createHash('sha256').update(value).digest('hex');
}

function collapseSpaces(value) {
  return value.replace(/\s+/g, ' ');
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function text(value) {
  return typeof value === 'string' ? value.trim() : '';
}

function isString(value) {
  return typeof value === 'string';
}

function stamp() {
  return new Date().toISOString();
}

export const KINDS = ['bug', 'feature', 'chore', 'security', 'debt'];
export const TIERS = ['push', 'pull', 'parse', 'ai'];

const SOURCE_ID = 'source_id';
const PAYLOAD_TEXT = [
  'source_id',
  'occurred_at',
  'raw_ref',
  'expected',
  'actual',
  'desired',
  'context',
  'why_no_script',
];
