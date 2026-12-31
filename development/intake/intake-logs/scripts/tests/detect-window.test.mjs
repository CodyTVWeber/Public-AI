import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readQueue, queuePath } from '../../../signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'detect-window.mjs');
const SINCE = '2026-03-02T00:00:00.000Z';

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

function withRoot(fn) {
  const root = mkdtempSync(join(tmpdir(), 'logs-win-'));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true });
  }
}

function lines(rows) {
  return `${rows.map((row) => JSON.stringify(row)).join('\n')}\n`;
}

test('one in-window error emits one logs signal', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE], lines([
      { level: 'error', message: 'save failed', service: 'api', occurred_at: '2026-03-02T01:00:00.000Z' },
    ]));
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'logs');
    assert.equal(row.kind, 'bug');
    assert.equal(row.title, 'api: save failed');
    assert.equal(row.tier, 'parse');
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('ids and timestamps collapse to one signature', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE], lines([
      { level: 'error', message: 'timeout 12 id=aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee', occurred_at: '2026-03-02T01:00:00.000Z' },
      { level: 'error', message: 'timeout 99 id=ffffffff-bbbb-cccc-dddd-eeeeeeeeeeee', occurred_at: '2026-03-02T02:00:00.000Z' },
    ]));
    assert.equal(got.status, 0);
    assert.equal(got.stdout.trim().split('\n').length, 1);
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('a second run updates the same fingerprint', () => {
  withRoot((root) => {
    const input = lines([
      { level: 'error', message: 'save failed', occurred_at: '2026-03-02T01:00:00.000Z' },
    ]);
    assert.equal(run(['--root', root, '--since', SINCE], input).status, 0);
    assert.equal(run(['--root', root, '--since', SINCE], input).status, 0);
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('three in-window warnings qualify and two do not', () => {
  withRoot((root) => {
    const two = run(['--root', root, '--since', SINCE, '--warn-threshold', '3'], lines([
      { level: 'warn', message: 'slow query', occurred_at: '2026-03-02T01:00:00.000Z' },
      { level: 'warn', message: 'slow query', occurred_at: '2026-03-02T01:01:00.000Z' },
    ]));
    assert.equal(two.status, 0);
    assert.equal(two.stdout, '');
    const three = run(['--root', root, '--since', SINCE, '--warn-threshold', '3'], lines([
      { level: 'warn', message: 'slow query', occurred_at: '2026-03-02T01:00:00.000Z' },
      { level: 'warn', message: 'slow query', occurred_at: '2026-03-02T01:01:00.000Z' },
      { level: 'warn', message: 'slow query', occurred_at: '2026-03-02T01:02:00.000Z' },
    ]));
    assert.equal(three.status, 0);
    assert.equal(JSON.parse(three.stdout.trim()).title, 'slow query');
  });
});

test('a sync or cron failure qualifies', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE], lines([
      { level: 'info', message: 'nightly sync failed', job: 'sync', occurred_at: '2026-03-02T01:00:00.000Z' },
    ]));
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).payload.actual, 'nightly sync failed');
  });
});

test('rows before since never emit', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE], lines([
      { level: 'error', message: 'old boom', occurred_at: '2026-03-01T01:00:00.000Z' },
    ]));
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('malformed lines go to unparsed and emit nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE], 'not-json\n');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const raw = readFileSync(join(root, '.ai/intake/unparsed/logs.jsonl'), 'utf8');
    assert.equal(raw.trim(), 'not-json');
  });
});

test('production_read false emits nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since', SINCE, '--production-read', 'false'], lines([
      { level: 'error', message: 'save failed', occurred_at: '2026-03-02T01:00:00.000Z' },
    ]));
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.match(got.stderr, /no access/);
  });
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});

test('since-hours keeps a recent error', () => {
  withRoot((root) => {
    const got = run(['--root', root, '--since-hours', '24'], lines([
      { level: 'error', message: 'save failed', occurred_at: new Date().toISOString() },
    ]));
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'save failed');
  });
});

test('an input file is read when --input is set', () => {
  withRoot((root) => {
    const path = join(root, 'rows.ndjson');
    writeFileSync(path, lines([
      { level: 'error', message: 'save failed', occurred_at: '2026-03-02T01:00:00.000Z' },
    ]));
    const got = run(['--root', root, '--since', SINCE, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'save failed');
  });
});
