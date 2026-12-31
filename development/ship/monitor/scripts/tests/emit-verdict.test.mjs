import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { queuePath, readQueue } from '../../../../intake/signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-verdict.mjs');

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

function withRoot(fn) {
  const root = mkdtempSync(join(tmpdir(), 'mon-'));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true });
  }
}

test('degraded emits one monitor signal', () => {
  withRoot((root) => {
    const got = run(['--root', root], JSON.stringify({
      verdict: 'degraded',
      title: 'checkout error rate',
      actual: 'rate 4x baseline',
    }));
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'monitor');
    assert.equal(row.kind, 'bug');
    assert.equal(row.title, 'checkout error rate');
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('unknown emits one monitor signal', () => {
  withRoot((root) => {
    const got = run(['--root', root], JSON.stringify({ verdict: 'unknown', title: 'health missing' }));
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'health missing');
  });
});

test('healthy emits nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], JSON.stringify({ verdict: 'healthy', title: 'ok' }));
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('a second degraded run updates the fingerprint', () => {
  withRoot((root) => {
    const body = JSON.stringify({ verdict: 'degraded', title: 'checkout error rate', actual: 'high' });
    assert.equal(run(['--root', root], body).status, 0);
    assert.equal(run(['--root', root], body).status, 0);
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('an input file is read when --input is set', () => {
  withRoot((root) => {
    const path = join(root, 'verdict.json');
    writeFileSync(path, JSON.stringify({ verdict: 'degraded', title: 'checkout error rate' }));
    const got = run(['--root', root, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'checkout error rate');
  });
});

test('empty stdin and a JSON array emit nothing', () => {
  withRoot((root) => {
    assert.equal(run(['--root', root], '').stdout, '');
    assert.equal(run(['--root', root], '[]').stdout, '');
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('degraded without title or actual uses the verdict defaults', () => {
  withRoot((root) => {
    const got = run(['--root', root], JSON.stringify({ verdict: 'degraded' }));
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.title, 'monitor degraded');
    assert.equal(row.payload.actual, 'degraded');
  });
});

test('malformed JSON emits nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], 'not-json');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});
