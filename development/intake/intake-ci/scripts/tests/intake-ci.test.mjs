import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-ci.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('a failed check prints a ci signal', () => {
  const got = run('{"name":"unit","conclusion":"failure","log_tail":"assert equal"}\n');
  assert.equal(got.status, 0);
  const row = JSON.parse(got.stdout.trim());
  assert.equal(row.source, 'ci');
  assert.equal(row.title, 'unit');
  assert.equal(row.payload.actual, 'assert equal');
  assert.equal(row.kind, 'bug');
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run('', ['--help']).status, 0);
  assert.equal(run('', ['--nope']).status, 2);
});

test('a success prints nothing', () => {
  const got = run('{"name":"unit","conclusion":"success"}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
});

test('a nameless failure goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'ci-'));
  try {
    const got = run('{"conclusion":"failure","log_tail":"assert equal"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/ci.jsonl');
    assert.equal(existsSync(path), true);
    assert.equal(JSON.parse(readFileSync(path, 'utf8').trim()).conclusion, 'failure');
  } finally {
    rmSync(root, { recursive: true });
  }
});
