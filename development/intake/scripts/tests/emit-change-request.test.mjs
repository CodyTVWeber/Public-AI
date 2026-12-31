import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-change-request.mjs');

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run({ args: ['--help'] }).status, 0);
  assert.equal(run({ args: ['-h'] }).status, 0);
  assert.equal(run({ args: ['--nope'] }).status, 2);
  assert.equal(run({ args: ['--root'] }).status, 2);
});

test('rejects an invalid signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-bad-'));
  try {
    const got = run({
      args: ['--root', root],
      input: `${JSON.stringify({ source: 'email', kind: 'feature', title: 'this skill should list cards' })}\n`,
    });
    assert.equal(got.status, 1);
    assert.match(got.stderr, /source_id|emit-change-request/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('reads FILE and honors --queue and --text', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-file-'));
  const path = join(root, 'row.json');
  const queue = join(root, 'named.jsonl');
  try {
    writeFileSync(path, `${JSON.stringify(row('personal note only', 'f1'))}\n`);
    const got = run({
      args: ['--queue', queue, '--text', 'this skill should list open cards', path],
    });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout).emitted, true);
    assert.equal(JSON.parse(readFileSync(queue, 'utf8').trim()).title, 'personal note only');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('emits a deterministic yes and drops a personal no', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-yes-'));
  try {
    const yes = run({
      args: ['--root', root],
      input: `${JSON.stringify(row('this skill should print a coverage panel', 'a1'))}\n`,
    });
    const no = run({
      args: ['--root', root],
      input: `${JSON.stringify(row('reply to the vendor about the lunch invite', 'a2'))}\n`,
    });
    assert.equal(yes.status, 0);
    assert.equal(JSON.parse(yes.stdout).emitted, true);
    assert.equal(no.status, 0);
    assert.equal(JSON.parse(no.stdout).emitted, false);
    assert.equal(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n').length, 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('unknown without --ai stays off the queue', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-unk-'));
  try {
    const got = run({
      args: ['--root', root],
      input: `${JSON.stringify(row('the coverage panel feels incomplete', 'b1'))}\n`,
    });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout).needs_ai, true);
    assert.equal(existsSync(join(root, '.ai/intake/signals.jsonl')), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test('unknown with --ai appends tier ai', () => {
  const root = mkdtempSync(join(tmpdir(), 'emit-ai-'));
  try {
    const got = run({
      args: ['--root', root, '--ai', '--why-no-script', 'no deterministic change-request rule'],
      input: `${JSON.stringify(row('the coverage panel feels incomplete', 'c1'))}\n`,
    });
    const line = JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim());
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout).emitted, true);
    assert.equal(line.tier, 'ai');
    assert.equal(line.payload.why_no_script, 'no deterministic change-request rule');
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function row(title, sourceId) {
  return {
    source: 'email',
    kind: 'feature',
    title,
    summary: title,
    refs: [],
    created: '2026-03-01T00:00:00Z',
    updated: '2026-03-01T00:00:00Z',
    payload: { source_id: sourceId },
    tier: 'parse',
  };
}

function run(opts) {
  return spawnSync(process.execPath, [script, ...(opts.args || [])], {
    input: opts.input || '',
    encoding: 'utf8',
  });
}
