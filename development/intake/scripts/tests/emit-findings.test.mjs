import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { queuePath, readQueue } from '../../signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-findings.mjs');

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

function withRoot(fn) {
  const root = mkdtempSync(join(tmpdir(), 'emit-'));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true });
  }
}

test('one finding appends one deduplicated signal', () => {
  withRoot((root) => {
    const row = {
      source: 'deps',
      kind: 'chore',
      title: 'example-lib outdated',
      source_id: 'example-lib',
      actual: 'behind',
    };
    const first = run(['--root', root], `${JSON.stringify(row)}\n`);
    const second = run(['--root', root], `${JSON.stringify({ ...row, actual: 'still behind' })}\n`);
    assert.equal(first.status, 0);
    assert.equal(second.status, 0);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.equal(queue[0].payload.actual, 'still behind');
    assert.equal(queue[0].source, 'deps');
    assert.equal(queue[0].kind, 'chore');
  });
});

test('an invalid finding exits 1 and writes nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], '{"source":"deps","kind":"chore"}\n');
    assert.equal(got.status, 1);
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('empty stdin emits nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], '');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
  });
});

test('an input file is read when --input is set', () => {
  withRoot((root) => {
    const path = join(root, 'findings.jsonl');
    writeFileSync(path, `${JSON.stringify({
      source: 'speed',
      kind: 'debt',
      title: 'suite_total',
      source_id: 'suite_total',
      actual: '12s',
    })}\n`);
    const got = run(['--root', root, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(readQueue(queuePath(root))[0].source, 'speed');
  });
});

test('malformed JSON exits 1', () => {
  withRoot((root) => {
    const got = run(['--root', root], 'not-json\n');
    assert.equal(got.status, 1);
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});
