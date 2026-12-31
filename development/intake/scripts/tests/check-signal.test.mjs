import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const check = join(dirname(fileURLToPath(import.meta.url)), '..', 'check-signal.mjs');

test('admits a valid signal onto the queue', () => {
  const root = mkdtempSync(join(tmpdir(), 'admit-'));
  try {
    const got = run({ args: ['--root', root], input: `${JSON.stringify(bugForm())}\n` });
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '{"ok":true}\n');
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).title, 'Save fails');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run({ args: ['--help'] }).status, 0);
  assert.equal(run({ args: ['--nope'] }).status, 2);
  assert.equal(run({ args: ['--root'] }).status, 2);
});

test('rejects an empty title', () => {
  const root = mkdtempSync(join(tmpdir(), 'reject-'));
  try {
    const got = run({ args: ['--root', root], input: `${JSON.stringify({ ...bugForm(), title: '' })}\n` });
    assert.equal(got.status, 1);
    assert.match(got.stderr, /title/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('reads a signal from FILE', () => {
  const root = mkdtempSync(join(tmpdir(), 'file-'));
  const path = join(root, 'signal.json');
  try {
    writeFileSync(path, `${JSON.stringify(bugForm())}\n`);
    const got = run({ args: ['--root', root, path] });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).title, 'Save fails');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('writes the queue path named by --queue', () => {
  const root = mkdtempSync(join(tmpdir(), 'queue-'));
  const path = join(root, 'named.jsonl');
  try {
    const got = run({ args: ['--queue', path], input: `${JSON.stringify(bugForm())}\n` });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(readFileSync(path, 'utf8').trim()).title, 'Save fails');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a duplicate fingerprint updates the queued signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'seen-'));
  try {
    const first = run({ args: ['--root', root], input: `${JSON.stringify(bugForm())}\n` });
    const second = run({
      args: ['--root', root],
      input: `${JSON.stringify({ ...bugForm(), actual: 'still missing' })}\n`,
    });
    const lines = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
    assert.equal(first.status, 0);
    assert.equal(second.status, 0);
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).payload.actual, 'still missing');
  } finally {
    rmSync(root, { recursive: true });
  }
});

function bugForm() {
  return {
    source: 'bug-form',
    source_id: 'abc',
    kind: 'bug',
    title: 'Save fails',
    actual: 'missing',
  };
}

function run(job) {
  return spawnSync(process.execPath, [check, ...(job.args || [])], {
    encoding: 'utf8',
    input: job.input || '',
  });
}
