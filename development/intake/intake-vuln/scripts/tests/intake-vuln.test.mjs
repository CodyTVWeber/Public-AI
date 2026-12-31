import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-vuln.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('an advisory with id and package prints a vuln signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'vuln-'));
  try {
    const got = run(
      '{"id":"adv-example","package":"example-lib","advisory":"fixed in next","occurred_at":"2026-01-04T00:00:00Z"}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'vuln');
    assert.equal(row.title, 'adv-example');
    assert.equal(row.kind, 'bug');
    assert.equal(row.tier, 'parse');
    assert.equal(row.payload.actual, 'fixed in next');
    assert.equal(row.payload.context, 'example-lib');
    const queued = JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim());
    assert.equal(queued.fingerprint, row.fingerprint);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('missing package goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'vuln-'));
  try {
    const got = run('{"id":"adv-example"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(existsSync(join(root, '.ai/intake/unparsed/vuln.jsonl')), true);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run('', ['--help']).status, 0);
  assert.equal(run('', ['--nope']).status, 2);
});
