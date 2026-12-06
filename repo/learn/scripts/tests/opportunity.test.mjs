import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromHit, problems, idOf } from '../lib/opportunity.mjs';

const envelope = {
  source: 'chat-transcript',
  source_id: 'session-alpha',
  occurred_at: '2026-01-15T10:00:00.000Z',
  raw_ref: '/tmp/fake/session-alpha.jsonl',
};

test('fromHit fills id and fingerprint', () => {
  const hit = { turn: 1, role: 'user', kind: 'correction', excerpt: 'No, use the other branch.' };
  const row = fromHit(hit, envelope);
  assert.equal(row.id, idOf([row.source, row.source_id, '1', row.kind, row.excerpt]));
  assert.equal(row.fingerprint, 'use other branch');
  assert.equal(row.raw_ref, `${envelope.raw_ref}#1`);
});

test('problems rejects missing source and empty excerpt', () => {
  const row = fromHit(
    { turn: 1, role: 'user', kind: 'correction', excerpt: 'No.' },
    envelope,
  );
  assert.deepEqual(problems(row), []);
  assert.ok(problems({ ...row, source: 'nope' }).includes('source'));
  assert.ok(problems({ ...row, excerpt: '  ' }).includes('excerpt'));
});

test('problems rejects unknown kind', () => {
  const row = fromHit(
    { turn: 1, role: 'user', kind: 'correction', excerpt: 'No.' },
    envelope,
  );
  assert.ok(problems({ ...row, kind: 'nope' }).includes('kind'));
});

test('same inputs share id', () => {
  const hit = { turn: 2, role: 'user', kind: 'disagreement', excerpt: 'I disagree with that split.' };
  const a = fromHit(hit, envelope);
  const b = fromHit(hit, envelope);
  assert.equal(a.id, b.id);
});