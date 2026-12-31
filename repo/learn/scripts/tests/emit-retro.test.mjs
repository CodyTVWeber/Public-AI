import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { queuePath, readQueue } from '../../../../development/intake/signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'emit-retro.mjs');

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

test('each lookback finding emits one retro signal', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const body = JSON.stringify({
      findings: [
        { fingerprint: 'fp-1', title: 'missed test', excerpt: 'no case' },
        { fingerprint: 'fp-1', title: 'missed test', excerpt: 'no case again' },
      ],
    });
    const got = run(['--root', root], body);
    assert.equal(got.status, 0);
    assert.equal(got.stdout.trim().split('\n').length, 1);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.equal(queue[0].source, 'retro');
    assert.equal(queue[0].kind, 'chore');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('lookback JSON uses report.findings and proposal', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const body = JSON.stringify({
      report: {
        findings: [
          { fingerprint: 'fp-2', proposal: 'add a case', excerpts: ['no test'] },
        ],
      },
    });
    const got = run(['--root', root], body);
    assert.equal(got.status, 0);
    const queue = readQueue(queuePath(root));
    assert.equal(queue.length, 1);
    assert.equal(queue[0].title, 'add a case');
    assert.equal(queue[0].payload.actual, 'no test');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('empty findings emit nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const got = run(['--root', root], JSON.stringify({ findings: [] }));
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('an input file is read when --input is set', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const path = join(root, 'lookback.json');
    writeFileSync(path, JSON.stringify({
      findings: [{ fingerprint: 'fp-3', title: 'missed test', excerpt: 'no case' }],
    }));
    const got = run(['--root', root, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(readQueue(queuePath(root)).length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a title without a fingerprint uses contentFingerprint', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const got = run(['--root', root], JSON.stringify({
      findings: [{ title: 'missed test', excerpt: 'No, use the other branch.' }],
    }));
    assert.equal(got.status, 0);
    const row = readQueue(queuePath(root))[0];
    assert.equal(row.title, 'missed test');
    assert.equal(row.payload.source_id.length, 64);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('two findings that share a content fingerprint emit once', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const got = run(['--root', root], JSON.stringify({
      findings: [
        { excerpt: 'No, use the other branch.', kinds: ['correction'] },
        { excerpt: 'No, use the other branch.', kinds: ['correction'] },
      ],
    }));
    assert.equal(got.status, 0);
    assert.equal(readQueue(queuePath(root)).length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a JSON array and a finding with only a fingerprint still emit', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    assert.equal(run(['--root', root], '[]').stdout, '');
    const got = run(['--root', root], JSON.stringify({
      findings: [{ fingerprint: 'fp-only' }],
    }));
    assert.equal(got.status, 0);
    assert.equal(readQueue(queuePath(root))[0].title, 'fp-only');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('malformed JSON emits nothing', () => {
  const root = mkdtempSync(join(tmpdir(), 'retro-'));
  try {
    const got = run(['--root', root], 'not-json');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});
