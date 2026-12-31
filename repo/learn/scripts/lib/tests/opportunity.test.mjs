import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { fromHit, idOf, problems } from '../opportunity.mjs';

const envelope = {
  source: 'chat-transcript',
  source_id: 'session-alpha',
  occurred_at: '2026-01-15T10:00:00.000Z',
  raw_ref: '/tmp/fake/session-alpha.jsonl',
};

function hit(over = {}) {
  return { turn: 1, role: 'user', kind: 'correction', excerpt: 'No, use the other branch.', ...over };
}

test('fromHit fills id via hashParts and content fingerprint', () => {
  const row = fromHit(hit(), envelope);
  const expectId = createHash('sha256')
    .update([row.source, row.source_id, '1', row.kind, row.excerpt].join('\n'))
    .digest('hex');
  assert.equal(row.id, expectId);
  assert.equal(row.id, idOf([row.source, row.source_id, '1', row.kind, row.excerpt]));
  assert.equal(row.fingerprint, 'use other branch');
  assert.equal(row.raw_ref, `${envelope.raw_ref}#1`);
  assert.equal(row.occurred_at, envelope.occurred_at);
});

test('fromHit omits blank optional envelope fields', () => {
  const row = fromHit(hit(), { source: 'live', source_id: 'x', occurred_at: '', raw_ref: '' });
  assert.equal(row.occurred_at, undefined);
  assert.equal(row.raw_ref, undefined);
});

test('problems rejects each required field', () => {
  const row = fromHit(hit({ excerpt: 'No.' }), envelope);
  assert.deepEqual(problems(row), []);
  assert.deepEqual(problems(null), ['shape']);
  assert.ok(problems({ ...row, id: '' }).includes('id'));
  assert.ok(problems({ ...row, source: 'nope' }).includes('source'));
  assert.ok(problems({ ...row, source_id: '' }).includes('source_id'));
  assert.ok(problems({ ...row, kind: 'nope' }).includes('kind'));
  assert.ok(problems({ ...row, turn: 0 }).includes('turn'));
  assert.ok(problems({ ...row, role: '' }).includes('role'));
  assert.ok(problems({ ...row, excerpt: '  ' }).includes('excerpt'));
  assert.ok(problems({ ...row, fingerprint: '' }).includes('fingerprint'));
  assert.ok(problems({ ...row, occurred_at: 1 }).includes('occurred_at'));
});
