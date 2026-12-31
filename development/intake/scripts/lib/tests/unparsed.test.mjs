import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { intakeRoot, writeUnparsed } from '../unparsed.mjs';

test('writes a string item and an object item', () => {
  const root = mkdtempSync(join(tmpdir(), 'unparsed-'));
  try {
    writeUnparsed({ root, source: 'ci', item: 'not-json' });
    writeUnparsed({ root, source: 'ci', item: { conclusion: 'failure' } });
    const lines = readFileSync(join(root, '.ai/intake/unparsed/ci.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines[0], 'not-json');
    assert.equal(JSON.parse(lines[1]).conclusion, 'failure');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('defaults the intake root when root is omitted', () => {
  assert.equal(intakeRoot(), join('.', '.ai', 'intake'));
  assert.equal(intakeRoot('/tmp/x'), join('/tmp/x', '.ai', 'intake'));
});
