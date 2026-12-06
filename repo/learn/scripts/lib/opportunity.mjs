import { createHash } from 'node:crypto';
import { fingerprint } from './fingerprint.mjs';

export const SOURCES = ['live', 'chat-transcript', 'cursor-cloud', 'cursor-pr', 'grok-bot'];
export const KINDS = [
  'correction', 'frustration', 'disagreement', 'rework', 'preference', 'denied', 'error', 'hook',
];

export function fromHit(hit, envelope) {
  const row = {
    source: envelope.source,
    source_id: envelope.source_id,
    kind: hit.kind,
    turn: hit.turn,
    role: hit.role,
    excerpt: hit.excerpt,
    fingerprint: fingerprint(hit.excerpt, hit.kind),
  };
  if (isString(envelope.occurred_at) && envelope.occurred_at) row.occurred_at = envelope.occurred_at;
  if (isString(envelope.raw_ref) && envelope.raw_ref) row.raw_ref = `${envelope.raw_ref}#${hit.turn}`;
  row.id = idOf([row.source, row.source_id, String(row.turn), row.kind, row.excerpt]);
  return row;
}

export function problems(row) {
  if (!row || typeof row !== 'object' || Array.isArray(row)) return ['shape'];
  if (!isString(row.id) || row.id === '') return ['id'];
  if (!SOURCES.includes(row.source)) return ['source'];
  if (!isString(row.source_id) || row.source_id === '') return ['source_id'];
  if (!KINDS.includes(row.kind)) return ['kind'];
  if (!Number.isInteger(row.turn) || row.turn < 1) return ['turn'];
  if (!isString(row.role) || row.role === '') return ['role'];
  if (!isString(row.excerpt) || row.excerpt.trim() === '') return ['excerpt'];
  if (!isString(row.fingerprint) || row.fingerprint === '') return ['fingerprint'];
  const optional = ['occurred_at', 'raw_ref'];
  const bad = optional.find((key) => row[key] !== undefined && !isString(row[key]));
  return bad ? [bad] : [];
}

export function idOf(parts) {
  return createHash('sha256').update(parts.join('\n')).digest('hex');
}

function isString(value) {
  return typeof value === 'string';
}