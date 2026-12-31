import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprintOf } from '../../signal.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const pull = join(here, '..', 'intake-pull.mjs');
const echoNewer = join(here, 'fixtures', 'echo-newer.mjs');
const echoRows = join(here, 'fixtures', 'echo-rows.mjs');
const exitSeven = join(here, 'fixtures', 'exit-seven.mjs');
const bug = join(here, '..', '..', 'intake-bugs', 'scripts', 'intake-bug.mjs');

test('advances the cursor and stays empty when nothing is new', () => {
  const root = tempRoot();
  try {
    const first = run(['--source', 'demo', '--root', root, '--', process.execPath, echoNewer]);
    assert.equal(first.status, 0);
    assert.equal(JSON.parse(first.stdout.trim()).occurred_at, '2026-01-02T00:00:00Z');
    const cursor = JSON.parse(readFileSync(join(root, '.ai/intake/cursor/demo.json'), 'utf8'));
    assert.equal(cursor.position, '2026-01-02T00:00:00Z');
    const second = run(['--source', 'demo', '--root', root, '--', process.execPath, echoNewer]);
    assert.equal(second.status, 0);
    assert.equal(second.stdout, '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('drains the spool through the command', () => {
  const root = tempRoot();
  try {
    mkdirSync(join(root, '.ai/intake/spool'), { recursive: true });
    writeFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), '{"title":"Save fails","actual":"row missing"}\n');
    const got = run(['--source', 'bug-form', '--root', root, '--', process.execPath, bug]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'Save fails');
    assert.equal(readFileSync(join(root, '.ai/intake/spool/bug-form.jsonl'), 'utf8'), '');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('keeps a later no-timestamp item and a shared timestamp item', () => {
  const root = tempRoot();
  try {
    const firstPath = writeRows({ root, name: 'first.jsonl', rows: [demoRow({ source_id: 'zzz', title: 'first boom' })] });
    assert.equal(JSON.parse(pullRows(root, firstPath).stdout.trim()).source_id, 'zzz');
    const secondPath = writeRows({ root, name: 'second.jsonl', rows: [demoRow({ source_id: 'aaa', title: 'second boom' })] });
    assert.equal(JSON.parse(pullRows(root, secondPath).stdout.trim()).source_id, 'aaa');
    const at = '2026-06-01T00:00:00Z';
    const thirdPath = writeRows({ root, name: 'third.jsonl', rows: [demoRow({ source_id: 'one', title: 'one', occurred_at: at })] });
    assert.equal(pullRows(root, thirdPath).status, 0);
    const fourthPath = writeRows({ root, name: 'fourth.jsonl', rows: [demoRow({ source_id: 'two', title: 'two', occurred_at: at })] });
    assert.equal(JSON.parse(pullRows(root, fourthPath).stdout.trim()).source_id, 'two');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('reads payload occurred_at and a string fingerprint', () => {
  const root = tempRoot();
  try {
    const row = {
      source: 'logs',
      source_id: 'nested',
      kind: 'bug',
      title: 'nested boom',
      payload: { source_id: 'nested', occurred_at: '2026-07-01T00:00:00Z' },
      fingerprint: 'abc123',
    };
    const path = writeRows({ root, name: 'nested.jsonl', rows: [row] });
    const got = pullRows(root, path);
    assert.equal(got.status, 0);
    const cursor = JSON.parse(readFileSync(join(root, '.ai/intake/cursor/demo.json'), 'utf8'));
    assert.equal(cursor.position, '2026-07-01T00:00:00Z');
    assert.deepEqual(cursor.seen, ['abc123']);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('treats a partial cursor as empty fields', () => {
  const root = tempRoot();
  try {
    mkdirSync(join(root, '.ai/intake/cursor'), { recursive: true });
    writeFileSync(join(root, '.ai/intake/cursor/demo.json'), '{"position":1,"seen":"nope"}\n');
    const got = run(['--source', 'demo', '--root', root, '--', process.execPath, echoNewer]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).source_id, 'demo-1');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('an unparsable line goes to unparsed', () => {
  const root = tempRoot();
  try {
    const rowsPath = join(root, 'bad.jsonl');
    writeFileSync(rowsPath, 'not-json\n');
    const got = pullRows(root, rowsPath);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/demo.jsonl');
    assert.equal(existsSync(path), true);
    assert.equal(readFileSync(path, 'utf8').trim(), 'not-json');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a failing command exits with that status', () => {
  const root = tempRoot();
  try {
    const got = run(['--source', 'demo', '--root', root, '--', process.execPath, exitSeven]);
    assert.equal(got.status, 7);
  } finally {
    rmSync(root, { recursive: true });
  }
});

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'intake-pull-'));
}

function demoRow(fields) {
  const row = {
    source: 'logs',
    source_id: fields.source_id,
    kind: 'bug',
    title: fields.title,
    occurred_at: fields.occurred_at || '',
    actual: 'boom',
  };
  row.fingerprint = fingerprintOf(row);
  return row;
}

function writeRows(job) {
  const path = join(job.root, job.name);
  writeFileSync(path, `${job.rows.map((row) => JSON.stringify(row)).join('\n')}\n`);
  return path;
}

function pullRows(root, rowsPath) {
  return run(['--source', 'demo', '--root', root, '--', process.execPath, echoRows, '--rows', rowsPath]);
}

function run(args) {
  return spawnSync(process.execPath, [pull, ...args], { encoding: 'utf8' });
}
