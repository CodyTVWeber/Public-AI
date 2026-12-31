import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'detect-outdated.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('an outdated row emits a pull deps signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'out-'));
  try {
    const got = run(
      '{"package":"example-lib","current":"old","wanted":"newer"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'deps');
    assert.equal(row.tier, 'pull');
    assert.equal(row.kind, 'chore');
    assert.equal(row.payload.actual, 'newer');
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).source, 'deps');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run('', ['--help']).status, 0);
  assert.equal(run('', ['--nope']).status, 2);
});
