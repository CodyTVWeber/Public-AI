import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'read-signals.mjs');

function run(args) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8' });
}

test('missing queue is empty', () => {
  const dir = mkdtempSync(join(tmpdir(), 'read-signals-'));
  try {
    const out = run(['--queue', join(dir, 'missing.jsonl')]);
    assert.equal(out.status, 0);
    const body = JSON.parse(out.stdout);
    assert.equal(body.count, 0);
    assert.deepEqual(body.signals, []);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('reads jsonl rows and skips blanks', () => {
  const dir = mkdtempSync(join(tmpdir(), 'read-signals-'));
  const queue = join(dir, 'signals.jsonl');
  writeFileSync(
    queue,
    [
      '',
      JSON.stringify({ source: 'human', source_id: 'a', kind: 'bug', title: 'Pay timeout' }),
      'not-json',
      JSON.stringify({ source: 'ci', source_id: 'b', kind: 'feature', title: 'Export csv' }),
      '',
    ].join('\n'),
  );
  try {
    const out = run(['--queue', queue]);
    assert.equal(out.status, 0);
    const body = JSON.parse(out.stdout);
    assert.equal(body.count, 2);
    assert.equal(body.signals[0].title, 'Pay timeout');
    assert.equal(body.signals[1].kind, 'feature');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('limit caps rows', () => {
  const dir = mkdtempSync(join(tmpdir(), 'read-signals-'));
  const queue = join(dir, 'signals.jsonl');
  writeFileSync(
    queue,
    [
      JSON.stringify({ source: 'logs', source_id: '1', kind: 'bug', title: 'One' }),
      JSON.stringify({ source: 'logs', source_id: '2', kind: 'bug', title: 'Two' }),
    ].join('\n'),
  );
  try {
    const out = run(['--queue', queue, '--limit', '1']);
    assert.equal(out.status, 0);
    assert.equal(JSON.parse(out.stdout).count, 1);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('bad args are usage', () => {
  assert.equal(run(['--limit', 'x']).status, 2);
  assert.equal(run(['--unknown']).status, 2);
});
