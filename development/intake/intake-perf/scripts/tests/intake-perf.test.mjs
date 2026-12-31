import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-perf.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('a metric past the line prints a perf signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'perf-'));
  try {
    const got = run(
      '{"name":"suite_total","value":12,"line":10,"occurred_at":"2026-01-05T00:00:00Z"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'perf');
    assert.equal(row.title, 'suite_total');
    assert.equal(row.kind, 'bug');
    assert.equal(row.payload.actual, '12');
    assert.equal(row.payload.context, '10');
    const queued = JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim());
    assert.equal(queued.fingerprint, row.fingerprint);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a metric under the line prints nothing', () => {
  const got = run('{"name":"suite_total","value":8,"line":10}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
});

test('missing numbers go to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'perf-'));
  try {
    const got = run('{"name":"suite_total"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(existsSync(join(root, '.ai/intake/unparsed/perf.jsonl')), true);
  } finally {
    rmSync(root, { recursive: true });
  }
});
