import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const bug = join(here, '..', '..', 'intake-bugs', 'scripts', 'intake-bug.mjs');
const ci = join(here, '..', '..', 'intake-ci', 'scripts', 'intake-ci.mjs');
const logs = join(here, '..', '..', 'intake-logs', 'scripts', 'intake-log.mjs');
const pattern = join(here, '..', '..', 'intake-logs', 'pattern.json');
const pull = join(here, '..', 'intake-pull.mjs');

function run(job) {
  return spawnSync(process.execPath, [job.script, ...(job.args || [])], {
    encoding: 'utf8',
    input: job.input || '',
  });
}

function queueOf(root) {
  return readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8')
    .trim()
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line));
}

test('bug form appends one parse signal to the queue', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-q-'));
  try {
    const got = run({
      script: bug,
      args: ['--root', root],
      input: '{"title":"Save fails","actual":"row missing"}\n',
    });
    assert.equal(got.status, 0);
    const rows = queueOf(root);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].source, 'bug-form');
    assert.equal(rows[0].tier, 'parse');
    assert.equal(rows[0].payload.actual, 'row missing');
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('failed check and matching log append parse signals', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-q-'));
  try {
    run({ script: ci, args: ['--root', root], input: '{"name":"unit","conclusion":"failure","log_tail":"assert equal"}\n' });
    run({
      script: logs,
      args: ['--config', pattern, '--root', root],
      input: '{"level":"error","message":"unhandled boom","service":"api"}\n',
    });
    const rows = queueOf(root);
    assert.equal(rows.length, 2);
    assert.deepEqual(rows.map((row) => row.source).sort(), ['ci', 'logs']);
    assert.equal(rows.every((row) => row.tier === 'parse'), true);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test('pull appends newer items and a repeat updates the same fingerprint', () => {
  const root = mkdtempSync(join(tmpdir(), 'intake-q-'));
  try {
    const first = run({
      script: pull,
      args: ['--source', 'bug-form', '--root', root, '--', process.execPath, bug],
      input: '',
    });
    const pushed = run({
      script: bug,
      args: ['--root', root],
      input: '{"title":"Save fails","actual":"row missing"}\n',
    });
    assert.equal(first.status, 0);
    assert.equal(pushed.status, 0);
    const again = run({
      script: bug,
      args: ['--root', root],
      input: '{"title":"Save fails","actual":"row missing"}\n',
    });
    assert.equal(again.status, 0);
    assert.equal(queueOf(root).length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});
