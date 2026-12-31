import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'detect-advisories.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('an advisory row emits a pull vuln signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'adv-'));
  try {
    const got = run(
      '{"id":"adv-example","package":"example-lib","advisory":"fixed upstream"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'vuln');
    assert.equal(row.tier, 'pull');
    assert.equal(row.title, 'adv-example');
    assert.equal(row.payload.context, 'example-lib');
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).fingerprint, row.fingerprint);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('missing package goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'adv-'));
  try {
    const got = run('{"id":"adv-example"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(existsSync(join(root, '.ai/intake/unparsed/vuln.jsonl')), true);
  } finally {
    rmSync(root, { recursive: true });
  }
});
