import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const push = join(dirname(fileURLToPath(import.meta.url)), '..', 'intake-push.mjs');
const envName = 'INTAKE_PUSH_HMAC';
const hmacKey = 'fixture-hmac-key';
const body = '{"title":"Save fails","actual":"row missing"}\n';

test('help exits 0 and missing args exit 2', () => {
  assert.equal(run({ args: ['--help'] }).status, 0);
  assert.equal(run({ args: ['--source', 'bug-form'] }).status, 2);
  assert.equal(run({ args: ['--nope'] }).status, 2);
});

test('rejects a bad signature and writes nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'push-'));
  try {
    const got = run({
      args: ['--source', 'bug-form', '--secret-env', envName, '--signature', '00'.repeat(32), '--root', root],
      input: body,
      env: { [envName]: hmacKey },
    });
    assert.equal(got.status, 1);
    assert.match(got.stderr, /signature/);
    assert.equal(existsSync(join(root, '.ai/intake/spool/bug-form.jsonl')), false);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('accepts a matching signature and spools the body', () => {
  const root = mkdtempSync(join(tmpdir(), 'push-'));
  try {
    const signature = `sha256=${createHmac('sha256', hmacKey).update(body).digest('hex')}`;
    const got = run({
      args: ['--source', 'bug-form', '--secret-env', envName, '--signature', signature, '--root', root],
      input: body,
      env: { [envName]: hmacKey },
    });
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '{"ok":true}\n');
    assert.match(readFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), 'utf8'), /Save fails/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('rejects a missing secret', () => {
  const root = mkdtempSync(join(tmpdir(), 'push-'));
  try {
    const signature = createHmac('sha256', hmacKey).update(body).digest('hex');
    const got = run({
      args: ['--source', 'bug-form', '--secret-env', envName, '--signature', signature, '--root', root],
      input: body,
    });
    assert.equal(got.status, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});

function run(job) {
  return spawnSync(process.execPath, [push, ...(job.args || [])], {
    encoding: 'utf8',
    input: job.input || '',
    env: Object.assign({}, process.env, job.env || {}),
  });
}
