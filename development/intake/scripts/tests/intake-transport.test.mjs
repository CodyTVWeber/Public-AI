import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const pull = join(here, '..', 'intake-pull.mjs');
const push = join(here, '..', 'intake-push.mjs');
const check = join(here, '..', 'check-signal.mjs');
const bug = join(here, '..', '..', 'intake-bugs', 'scripts', 'intake-bug.mjs');
const echoNewer = join(here, 'fixtures', 'echo-newer.mjs');

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'intake-root-'));
}

function runNode(job) {
  return spawnSync(process.execPath, [job.script, ...job.args], {
    encoding: 'utf8',
    input: job.input || '',
    env: Object.assign({}, process.env, job.env || {}),
  });
}

test('pull advances the cursor and stays empty when nothing is new', () => {
  const root = tempRoot();
  try {
    const first = runNode({
      script: pull,
      args: ['--source', 'demo', '--root', root, '--', process.execPath, echoNewer],
    });
    assert.equal(first.status, 0);
    const row = JSON.parse(first.stdout.trim());
    assert.equal(row.occurred_at, '2026-01-02T00:00:00Z');
    const cursor = JSON.parse(readFileSync(join(root, '.ai/intake/cursor/demo.json'), 'utf8'));
    assert.equal(cursor.position, '2026-01-02T00:00:00Z');
    const second = runNode({
      script: pull,
      args: ['--source', 'demo', '--root', root, '--', process.execPath, echoNewer],
    });
    assert.equal(second.status, 0);
    assert.equal(second.stdout, '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('push rejects a bad signature, spools a good one, and pull drains the spool', () => {
  const root = tempRoot();
  const body = '{"title":"Save fails","actual":"row missing","occurred_at":"2026-03-01T00:00:00Z"}\n';
  const hmacKey = 'fixture-hmac-key';
  const envName = 'INTAKE_PUSH_HMAC';
  try {
    const bad = runNode({
      script: push,
      args: ['--source', 'bug-form', '--secret-env', envName, '--signature', '00'.repeat(32), '--root', root],
      input: body,
      env: { [envName]: hmacKey },
    });
    assert.equal(bad.status, 1);
    assert.equal(existsSync(join(root, '.ai/intake/spool/bug-form.jsonl')), false);

    const signature = createHmac('sha256', hmacKey).update(body).digest('hex');
    const good = runNode({
      script: push,
      args: ['--source', 'bug-form', '--secret-env', envName, '--signature', signature, '--root', root],
      input: body,
      env: { [envName]: hmacKey },
    });
    assert.equal(good.status, 0);
    assert.match(readFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), 'utf8'), /Save fails/);

    const drained = runNode({
      script: pull,
      args: ['--source', 'bug-form', '--root', root, '--', process.execPath, bug],
    });
    assert.equal(drained.status, 0);
    const row = JSON.parse(drained.stdout.trim());
    assert.equal(row.source, 'bug-form');
    assert.equal(row.title, 'Save fails');
    assert.equal(readFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), 'utf8'), '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a duplicate fingerprint updates the queue', () => {
  const root = tempRoot();
  const signal = {
    source: 'bug-form',
    source_id: 'abc',
    kind: 'bug',
    title: 'Save fails',
    actual: 'missing',
  };
  try {
    const first = runNode({ script: check, args: ['--root', root], input: `${JSON.stringify(signal)}\n` });
    assert.equal(first.status, 0);
    const second = runNode({
      script: check,
      args: ['--root', root],
      input: `${JSON.stringify({ ...signal, actual: 'still missing' })}\n`,
    });
    assert.equal(second.status, 0);
    const lines = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
    assert.equal(lines.length, 1);
    assert.equal(JSON.parse(lines[0]).payload.actual, 'still missing');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('an unmappable item goes to unparsed', () => {
  const root = tempRoot();
  try {
    const got = runNode({ script: bug, args: ['--root', root], input: '{"title":"Save fails"}\n' });
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/bug-form.jsonl');
    assert.equal(existsSync(path), true);
    const row = JSON.parse(readFileSync(path, 'utf8').trim());
    assert.equal(row.title, 'Save fails');
  } finally {
    rmSync(root, { recursive: true });
  }
});
