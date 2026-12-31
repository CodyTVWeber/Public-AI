import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-bug.mjs');

function run(input) {
  return spawnSync(process.execPath, [tool], { encoding: 'utf8', input });
}

test('a form with title and actual prints a bug signal', () => {
  const got = run('{"title":"Save fails","expected":"row appears","actual":"row missing","desired":"row appears","steps":"click save"}\n');
  assert.equal(got.status, 0);
  const row = JSON.parse(got.stdout.trim());
  assert.equal(row.source, 'bug-form');
  assert.equal(row.kind, 'bug');
  assert.equal(row.payload.actual, 'row missing');
  assert.equal(row.payload.context, 'click save');
});

test('a form without actual prints nothing', () => {
  const got = run('{"title":"Save fails"}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(spawnSync(process.execPath, [tool, '--help'], { encoding: 'utf8' }).status, 0);
  assert.equal(spawnSync(process.execPath, [tool, '--nope'], { encoding: 'utf8' }).status, 2);
});
