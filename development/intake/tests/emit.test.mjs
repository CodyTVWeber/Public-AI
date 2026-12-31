import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseEmitArgs, parseJsonObject, printSignal, writeSignal } from '../emit.mjs';
import { queuePath, readQueue } from '../signal.mjs';

test('parseEmitArgs reads help, input, and root', () => {
  assert.deepEqual(parseEmitArgs(['--help']), { help: true });
  assert.deepEqual(parseEmitArgs(['--input', 'a.json', '--root', 'r']), { input: 'a.json', root: 'r' });
  assert.equal(parseEmitArgs(['--nope']).bad, true);
});

test('parseJsonObject admits one object and rejects arrays and junk', () => {
  assert.deepEqual(parseJsonObject('{"a":1}'), { a: 1 });
  assert.equal(parseJsonObject('[]'), null);
  assert.equal(parseJsonObject('not-json'), null);
  assert.equal(parseJsonObject(''), null);
});

test('writeSignal appends one queue line', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-h-'));
  try {
    const stored = writeSignal(root, {
      source: 'deps',
      kind: 'chore',
      title: 'example-lib outdated',
      source_id: 'example-lib',
      actual: 'behind',
    });
    assert.equal(stored.ok, true);
    assert.equal(readQueue(queuePath(root)).length, 1);
    assert.equal(printSignal(stored).ok, true);
    assert.equal(printSignal({ ok: false }).ok, false);
  } finally {
    rmSync(root, { recursive: true });
  }
});
