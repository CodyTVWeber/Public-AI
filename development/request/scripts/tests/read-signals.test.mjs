import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'read-signals.mjs');

test('prints queued signals as a JSON array', () => {
  const root = mkdtempSync(join(tmpdir(), 'req-'));
  const dir = join(root, '.ai', 'intake');
  mkdirSync(dir, { recursive: true });
  const row = { fingerprint: 'abc', source: 'logs', kind: 'bug', title: 'boom', tier: 'parse' };
  writeFileSync(join(dir, 'signals.jsonl'), `${JSON.stringify(row)}\n`);
  try {
    const got = spawnSync(process.execPath, [tool, '--root', root], { encoding: 'utf8' });
    assert.equal(got.status, 0);
    assert.deepEqual(JSON.parse(got.stdout), [row]);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('prints an empty array when the queue is missing', () => {
  const root = mkdtempSync(join(tmpdir(), 'req-'));
  try {
    const got = spawnSync(process.execPath, [tool, '--root', root], { encoding: 'utf8' });
    assert.equal(got.status, 0);
    assert.deepEqual(JSON.parse(got.stdout), []);
  } finally {
    rmSync(root, { recursive: true });
  }
});
