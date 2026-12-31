import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-ci.mjs');

function run(input) {
  return spawnSync(process.execPath, [tool], { encoding: 'utf8', input });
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

test('a success prints nothing', () => {
  const got = run('{"name":"unit","conclusion":"success"}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
});
