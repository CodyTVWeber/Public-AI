import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const tool = join(here, '..', 'intake-log.mjs');
const pattern = join(here, '..', '..', 'pattern.json');
const check = join(here, '..', '..', '..', 'scripts', 'check-signal.mjs');

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, '--config', pattern, ...args], {
    encoding: 'utf8',
    input,
  });
}

test('admitted error line prints a signal and writes a file', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
  const line = '{"level":"error","message":"unhandled boom","service":"api"}\n';
  const got = run(['--out', outDir, '--root', outDir], line);
  assert.equal(got.status, 0);
  const files = readdirSync(outDir);
  assert.equal(files.filter((name) => name.startsWith('signal-')).length, 1);
  const row = JSON.parse(got.stdout.trim());
  assert.equal(row.source, 'logs');
  assert.equal(row.kind, 'bug');
  assert.equal(row.tier, 'parse');
  assert.equal(row.title, 'api: unhandled boom');
  assert.equal(row.payload.actual, 'unhandled boom');
  assert.equal(row.payload.context, 'level=error\nservice=api');
  assert.equal(row.refs[0], 'message~unhandled');
  assert.match(row.payload.source_id, /^[a-f0-9]{64}$/);
  const checked = spawnSync(process.execPath, [check, '--root', outDir], { encoding: 'utf8', input: got.stdout });
  rmSync(outDir, { recursive: true });
  assert.equal(checked.status, 0);
});

test('info level yields empty stdout and no files', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
  const got = run(['--out', outDir], '{"level":"info","message":"unhandled boom"}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
  assert.deepEqual(readdirSync(outDir), []);
  rmSync(outDir, { recursive: true });
});

test('error without pattern yields empty stdout', () => {
  const outDir = mkdtempSync(join(tmpdir(), 'intake-'));
  const got = run(['--out', outDir], '{"level":"error","message":"disk full"}\n');
  assert.equal(got.status, 0);
  assert.equal(got.stdout, '');
  assert.deepEqual(readdirSync(outDir), []);
  rmSync(outDir, { recursive: true });
});

test('help exits 0 and bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
  assert.equal(run(['--input']).status, 2);
  assert.equal(run(['--cursor']).status, 2);
});

test('an error with no service uses the message as the title', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-'));
  try {
    const got = run(['--root', root], '\n{"level":"error","message":"unhandled boom"}\n');
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'unhandled boom');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('the default pattern admits a matching error line', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-'));
  try {
    const got = spawnSync(process.execPath, [tool, '--root', root], {
      encoding: 'utf8',
      input: '{"level":"error","message":"unhandled boom","service":"api"}\n',
    });
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'api: unhandled boom');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('a bad json line goes to unparsed', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-'));
  try {
    const got = run(['--root', root, '--cursor', 't1'], 'not-json\n');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const path = join(root, '.ai/intake/unparsed/logs.jsonl');
    assert.equal(existsSync(path), true);
    assert.equal(readFileSync(path, 'utf8').trim(), 'not-json');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('reads an input file', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-'));
  try {
    const path = join(root, 'rows.jsonl');
    writeFileSync(path, '{"level":"error","message":"unhandled boom","service":"api"}\n');
    const got = run(['--root', root, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'api: unhandled boom');
  } finally {
    rmSync(root, { recursive: true });
  }
});
