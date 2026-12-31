import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const writeIssue = join(dirname(fileURLToPath(import.meta.url)), '..', 'write-issue.mjs');

test('help exits 0 and missing args exit 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
  assert.equal(run(['--signal', 'x', '--date', 'nope', '--dir', 'y']).status, 2);
  assert.equal(run(['--signal', 'x', '--date', '2026-12-01']).status, 2);
});

test('rejects an empty title', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  try {
    const signal = writeSignal(dir, {
      source: 'logs',
      source_id: 'abc',
      kind: 'bug',
      title: '',
      actual: 'throws',
    });
    const wrote = run(['--signal', signal, '--date', '2026-12-01', '--dir', dir]);
    assert.equal(wrote.status, 1);
    assert.match(wrote.stderr, /title/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('exits 3 when the issue file already exists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  try {
    const signal = writeSignal(dir, {
      source: 'logs',
      source_id: 'abc',
      kind: 'bug',
      title: 'api boom',
      actual: 'throws',
    });
    const args = ['--signal', signal, '--date', '2026-12-01', '--dir', dir];
    assert.equal(run(args).status, 0);
    assert.equal(run(args).status, 3);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('writes payload fields into a bug writeup', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  try {
    const signal = writeSignal(dir, {
      source: 'logs',
      kind: 'bug',
      title: 'api boom',
      payload: {
        source_id: 'abc',
        actual: 'throws',
        expected: 'returns 200',
        desired: 'returns 200',
        context: 'POST /save',
        greenfield: true,
      },
      tier: 'parse',
    });
    const wrote = run(['--signal', signal, '--date', '2026-12-01', '--dir', dir]);
    const text = readFileSync(wrote.stdout.trim(), 'utf8');
    assert.equal(wrote.status, 0);
    assert.match(text, /throws/);
    assert.match(text, /returns 200/);
    assert.match(text, /POST \/save/);
    assert.match(text, /greenfield: yes/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('a punctuation-only title slugs to issue', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  try {
    const signal = writeSignal(dir, {
      source: 'logs',
      source_id: 'abc',
      kind: 'bug',
      title: '!!!',
      actual: 'throws',
    });
    const wrote = run(['--signal', signal, '--date', '2026-12-01', '--dir', dir]);
    assert.equal(wrote.status, 0);
    assert.match(wrote.stdout, /2026-12-01-logs-issue\.md/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('writes a non-bug body for a feature signal', () => {
  const dir = mkdtempSync(join(tmpdir(), 'issue-'));
  try {
    const signal = writeSignal(dir, {
      source: 'logs',
      source_id: 'abc',
      kind: 'feature',
      title: 'export csv',
      expected: 'csv downloads',
      actual: 'no button',
      desired: 'csv downloads',
      context: 'reports page',
    });
    const wrote = run(['--signal', signal, '--date', '2026-12-01', '--dir', dir]);
    const text = readFileSync(wrote.stdout.trim(), 'utf8');
    assert.equal(wrote.status, 0);
    assert.match(text, /# Issue: export csv/);
    assert.match(text, /kind: feature/);
    assert.match(text, /csv downloads/);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

function writeSignal(dir, row) {
  const path = join(dir, 'signal.json');
  writeFileSync(path, JSON.stringify(row));
  return path;
}

function run(args) {
  return spawnSync(process.execPath, [writeIssue, ...args], { encoding: 'utf8' });
}
