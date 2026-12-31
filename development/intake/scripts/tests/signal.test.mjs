import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { append, queuePath, signal, validate } from '../../signal.mjs';

function sample(over = {}) {
  return signal({
    source: 'bug-form',
    kind: 'bug',
    title: 'Save fails',
    summary: 'row missing',
    refs: ['form://save'],
    created: '2026-03-01T00:00:00Z',
    updated: '2026-03-01T00:00:00Z',
    payload: { source_id: 'abc', actual: 'row missing' },
    tier: 'parse',
    ...over,
  });
}

describe('validate', () => {
  test('accepts a complete signal', () => {
    assert.deepEqual(validate(sample()), []);
  });

  test('rejects a missing title', () => {
    assert.deepEqual(validate(sample({ title: '  ' })), ['title']);
  });

  test('rejects an unknown tier', () => {
    assert.deepEqual(validate({ ...sample(), tier: 'ai-fallback' }), ['tier']);
  });

  test('ai tier requires why_no_script in payload', () => {
    assert.deepEqual(validate(sample({ tier: 'ai' })), ['why_no_script']);
    assert.deepEqual(validate(sample({ tier: 'ai', payload: { source_id: 'abc', why_no_script: 'no parser' } })), []);
  });

  test('accepts any non-empty source and the widened kinds', () => {
    assert.deepEqual(validate(sample({ source: 'email', kind: 'chore' })), []);
  });
});

describe('append', () => {
  test('writes one validated line to the queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'queue-'));
    const path = queuePath(root);
    try {
      const stored = append(path, sample());
      const lines = readFileSync(path, 'utf8').trim().split('\n');
      assert.equal(stored.ok, true);
      assert.equal(lines.length, 1);
      const row = JSON.parse(lines[0]);
      assert.equal(row.fingerprint, stored.fingerprint);
      assert.equal(row.id, row.fingerprint);
      assert.equal(row.title, 'Save fails');
      assert.equal(row.tier, 'parse');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('updates the existing fingerprint instead of duplicating', () => {
    const root = mkdtempSync(join(tmpdir(), 'queue-'));
    const path = queuePath(root);
    try {
      append(path, sample());
      const second = append(path, sample({ summary: 'row still missing', updated: '2026-03-02T00:00:00Z' }));
      const lines = readFileSync(path, 'utf8').trim().split('\n');
      assert.equal(second.updated, true);
      assert.equal(lines.length, 1);
      const row = JSON.parse(lines[0]);
      assert.equal(row.summary, 'row still missing');
      assert.equal(row.updated, '2026-03-02T00:00:00Z');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('rejects an invalid signal and leaves the queue empty', () => {
    const root = mkdtempSync(join(tmpdir(), 'queue-'));
    const path = queuePath(root);
    try {
      const stored = append(path, sample({ title: '' }));
      assert.equal(stored.ok, false);
      assert.deepEqual(stored.problems, ['title']);
      assert.equal(existsSync(path), false);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
