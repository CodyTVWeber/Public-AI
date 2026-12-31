import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-clean-code.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('a finding prints a clean-code signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'clean-'));
  try {
    const got = run(
      '{"path":"src/app.mjs","finding":"file too long","rule":"file-size"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'clean-code');
    assert.equal(row.kind, 'debt');
    assert.equal(row.title, 'src/app.mjs');
    assert.equal(row.payload.actual, 'file too long');
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).source, 'clean-code');
  } finally {
    rmSync(root, { recursive: true });
  }
});
