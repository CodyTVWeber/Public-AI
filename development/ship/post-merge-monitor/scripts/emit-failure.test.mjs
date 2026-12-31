import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { emitMonitorFailure } from './emit-failure.mjs';
import { queuePath, readQueue } from '../../../intake/signal.mjs';

test('a failed monitor run appends one monitor signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-'));
  try {
    const stored = emitMonitorFailure({
      root,
      sha: 'abc1234deadbeef',
      reason: 'smoke failed',
    });
    assert.equal(stored.ok, true);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.equal(queue[0].source, 'monitor');
    assert.equal(queue[0].title, 'post-merge monitor failed');
    assert.match(queue[0].payload.actual, /smoke failed/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a missing sha and reason still emit one signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-'));
  try {
    const stored = emitMonitorFailure({ root });
    assert.equal(stored.ok, true);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.match(queue[0].payload.actual, /monitor failed/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('the same sha updates the fingerprint', () => {
  const root = mkdtempSync(join(tmpdir(), 'pmm-'));
  try {
    emitMonitorFailure({ root, sha: 'abc1234deadbeef', reason: 'smoke failed' });
    emitMonitorFailure({ root, sha: 'abc1234deadbeef', reason: 'health failed' });
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.match(queue[0].payload.actual, /health failed/);
  } finally {
    rmSync(root, { recursive: true });
  }
});
