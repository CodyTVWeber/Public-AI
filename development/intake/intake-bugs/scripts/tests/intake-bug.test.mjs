import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-bug.mjs');

function run(input, args = []) {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('a form with title and actual prints a bug signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'bug-'));
  try {
    const got = run(
      '{"title":"Save fails","expected":"row appears","actual":"row missing","desired":"row appears","steps":"click save","occurred_at":"2026-01-02T00:00:00Z","greenfield":true}\n',
      ['--root', root],
    );
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'bug-form');
    assert.equal(row.kind, 'bug');
    assert.equal(row.tier, 'parse');
    assert.equal(row.title, 'Save fails');
    assert.equal(row.payload.actual, 'row missing');
    assert.equal(row.payload.expected, 'row appears');
    assert.equal(row.payload.desired, 'row appears');
    assert.equal(row.payload.context, 'click save');
    assert.equal(row.payload.occurred_at, '2026-01-02T00:00:00Z');
    assert.equal(row.payload.greenfield, true);
    assert.match(row.payload.source_id, /^[a-f0-9]{64}$/);
    const queued = JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim());
    assert.equal(queued.fingerprint, row.fingerprint);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a form without actual prints nothing and goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'bug-'));
  try {
    const got = run('{"title":"Save fails"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/bug-form.jsonl');
    assert.equal(existsSync(path), true);
    assert.equal(JSON.parse(readFileSync(path, 'utf8').trim()).title, 'Save fails');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a form without title goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'bug-'));
  try {
    const got = run('{"actual":"row missing"}\n', ['--root', root]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/bug-form.jsonl');
    assert.equal(existsSync(path), true);
    assert.equal(JSON.parse(readFileSync(path, 'utf8').trim()).actual, 'row missing');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(spawnSync(process.execPath, [tool, '--help'], { encoding: 'utf8' }).status, 0);
  assert.equal(spawnSync(process.execPath, [tool, '--nope'], { encoding: 'utf8' }).status, 2);
});
