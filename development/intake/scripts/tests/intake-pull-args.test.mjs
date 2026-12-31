import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pull = join(here, '..', 'intake-pull.mjs');
const echoNewer = join(here, 'fixtures', 'echo-newer.mjs');

test('help exits 0 and a missing source exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--', process.execPath, echoNewer]).status, 2);
});

test('a corrupt cursor is treated as empty', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-root-'));
  try {
    const first = run(['--source', 'demo', '--root', root, '--', process.execPath, echoNewer]);
    assert.equal(first.status, 0);
    writeFileSync(join(root, '.ai/intake/cursor/demo.json'), 'not-json\n');
    const again = run(['--source', 'demo', '--root', root, '--', process.execPath, echoNewer]);
    assert.equal(again.status, 0);
    assert.equal(JSON.parse(again.stdout.trim()).source_id, 'demo-1');
  } finally {
    rmSync(root, { recursive: true });
  }
});

function run(args) {
  return spawnSync(process.execPath, [pull, ...args], { encoding: 'utf8' });
}
