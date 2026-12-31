import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-actions-checks.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('maps check_name rows onto detect-checks signals', () => {
  const root = mkdtempSync(join(tmpdir(), 'actions-'));
  try {
    const got = run(
      '{"check_name":"unit","conclusion":"failure","log_tail":"assert equal"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'ci');
    assert.equal(row.title, 'unit');
    assert.match(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8'), /unit/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0', () => {
  assert.equal(run('', ['--help']).status, 0);
});
