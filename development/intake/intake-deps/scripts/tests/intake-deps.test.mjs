import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-deps.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('an outdated package prints a deps signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'deps-'));
  try {
    const got = run(
      '{"package":"example-lib","current":"old","wanted":"newer"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'deps');
    assert.equal(row.kind, 'chore');
    assert.equal(row.title, 'example-lib');
    assert.equal(row.payload.actual, 'newer');
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).source, 'deps');
  } finally {
    rmSync(root, { recursive: true });
  }
});
