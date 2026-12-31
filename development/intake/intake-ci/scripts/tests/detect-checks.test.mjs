import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { queuePath, readQueue } from '../../../signal.mjs';

const tool = join(dirname(fileURLToPath(import.meta.url)), '..', 'detect-checks.mjs');

function run(args, input = '') {
  return spawnSync(process.execPath, [tool, ...args], { encoding: 'utf8', input });
}

function withRoot(fn) {
  const root = mkdtempSync(join(tmpdir(), 'ci-det-'));
  try {
    return fn(root);
  } finally {
    rmSync(root, { recursive: true });
  }
}

test('a failed check emits one ci signal', () => {
  withRoot((root) => {
    const got = run(['--root', root], '{"name":"suite","conclusion":"failure","log_tail":"assert equal"}\n');
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'ci');
    assert.equal(row.kind, 'bug');
    assert.equal(row.title, 'suite');
    assert.equal(row.payload.actual, 'assert equal');
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('exit non-zero admits the same as conclusion failure', () => {
  withRoot((root) => {
    const got = run(['--root', root], '{"name":"lint","exit":1,"log_tail":"error"}\n');
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'lint');
  });
});

test('a passing check emits nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], '{"name":"suite","conclusion":"success","exit":0}\n');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    assert.equal(readQueue(queuePath(root)).length, 0);
  });
});

test('two failures with the same name emit one signal', () => {
  withRoot((root) => {
    const got = run(['--root', root], [
      '{"name":"suite","conclusion":"failure","log_tail":"one"}',
      '{"name":"suite","conclusion":"failure","log_tail":"two"}',
      '',
    ].join('\n'));
    assert.equal(got.status, 0);
    assert.equal(got.stdout.trim().split('\n').length, 1);
    assert.equal(readQueue(queuePath(root)).length, 1);
  });
});

test('a nameless failure goes to unparsed', () => {
  withRoot((root) => {
    const got = run(['--root', root], '{"conclusion":"failure","log_tail":"assert equal"}\n');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const raw = JSON.parse(readFileSync(join(root, '.ai/intake/unparsed/ci.jsonl'), 'utf8').trim());
    assert.equal(raw.conclusion, 'failure');
  });
});

test('an input file is read when --input is set', () => {
  withRoot((root) => {
    const path = join(root, 'checks.ndjson');
    writeFileSync(path, '{"name":"suite","conclusion":"failure","log_tail":"assert equal"}\n');
    const got = run(['--root', root, '--input', path]);
    assert.equal(got.status, 0);
    assert.equal(JSON.parse(got.stdout.trim()).title, 'suite');
  });
});

test('malformed lines go to unparsed and emit nothing', () => {
  withRoot((root) => {
    const got = run(['--root', root], 'not-json\n');
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '');
    const raw = readFileSync(join(root, '.ai/intake/unparsed/ci.jsonl'), 'utf8');
    assert.equal(raw.trim(), 'not-json');
  });
});

test('help exits 0 and a bad flag exits 2', () => {
  assert.equal(run(['--help']).status, 0);
  assert.equal(run(['--nope']).status, 2);
});
