import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprintOf, KINDS, problems, signal, SOURCES } from '../lib/signal.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const check = join(here, '..', 'check-signal.mjs');
const bug = join(here, '..', '..', 'intake-bugs', 'scripts', 'intake-bug.mjs');
const ci = join(here, '..', '..', 'intake-ci', 'scripts', 'intake-ci.mjs');
const logs = join(here, '..', '..', 'intake-logs', 'scripts', 'intake-log.mjs');
const pattern = join(here, '..', '..', 'intake-logs', 'pattern.json');

function run(job) {
  return spawnSync(process.execPath, [job.script, ...(job.args || [])], {
    encoding: 'utf8',
    input: job.input || '',
  });
}

function bugForm() {
  return {
    source: 'bug-form',
    source_id: 'abc',
    kind: 'bug',
    title: 'Save fails',
    greenfield: false,
    occurred_at: '',
    raw_ref: '',
    expected: '',
    actual: 'missing',
    desired: '',
    context: '',
  };
}

describe('signal pin', () => {
  test('closed sources and kinds stay bug-form and bug', () => {
    assert.deepEqual(SOURCES, ['logs', 'bug-form', 'feature-form', 'ci', 'vuln', 'perf', 'replay']);
    assert.deepEqual(KINDS, ['bug', 'feature']);
  });

  test('builds fingerprint from source, source_id, and normalized title', () => {
    const row = signal(bugForm());
    const title = 'save fails';
    const expect = createHash('sha256').update(['bug-form', 'abc', title].join('\n')).digest('hex');
    assert.equal(row.fingerprint, expect);
    assert.equal(fingerprintOf(row), expect);
    assert.equal(row.source, 'bug-form');
    assert.equal(row.kind, 'bug');
    assert.equal(row.actual, 'missing');
  });

  test('rejects an unknown source and an empty title', () => {
    assert.deepEqual(problems({ ...bugForm(), source: 'email' }), ['source']);
    assert.deepEqual(problems({ ...bugForm(), title: '  ' }), ['title']);
  });

  test('ai-fallback requires why_no_script', () => {
    assert.deepEqual(problems({ ...bugForm(), tier: 'ai-fallback' }), ['why_no_script']);
    assert.deepEqual(problems({ ...bugForm(), tier: 'ai-fallback', why_no_script: 'no parser' }), []);
  });
});

describe('check-signal pin', () => {
  test('admits a valid signal', () => {
    const got = run({ script: check, input: `${JSON.stringify(bugForm())}\n` });
    assert.equal(got.status, 0);
    assert.equal(got.stdout, '{"ok":true}\n');
  });

  test('rejects a duplicate fingerprint in --seen', () => {
    const root = mkdtempSync(join(tmpdir(), 'seen-'));
    const seen = join(root, 'seen.txt');
    try {
      const first = run({ script: check, args: ['--seen', seen], input: `${JSON.stringify(bugForm())}\n` });
      const second = run({ script: check, args: ['--seen', seen], input: `${JSON.stringify(bugForm())}\n` });
      assert.equal(first.status, 0);
      assert.equal(second.status, 1);
      assert.match(second.stderr, /fingerprint/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe('sub-intake pin', () => {
  test('bug form prints source_id, actual, and context', () => {
    const got = run({
      script: bug,
      input: '{"title":"Save fails","expected":"row appears","actual":"row missing","desired":"row appears","steps":"click save"}\n',
    });
    const row = JSON.parse(got.stdout.trim());
    assert.equal(got.status, 0);
    assert.equal(row.source, 'bug-form');
    assert.equal(row.kind, 'bug');
    assert.equal(row.actual, 'row missing');
    assert.equal(row.context, 'click save');
    assert.match(row.source_id, /^[a-f0-9]{64}$/);
    assert.match(row.fingerprint, /^[a-f0-9]{64}$/);
  });

  test('failed check prints ci title and log tail', () => {
    const got = run({ script: ci, input: '{"name":"unit","conclusion":"failure","log_tail":"assert equal"}\n' });
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'ci');
    assert.equal(row.title, 'unit');
    assert.equal(row.actual, 'assert equal');
  });

  test('matching error log prints logs title and source_id', () => {
    const got = run({
      script: logs,
      args: ['--config', pattern],
      input: '{"level":"error","message":"unhandled boom","service":"api"}\n',
    });
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, 'logs');
    assert.equal(row.title, 'api: unhandled boom');
    assert.equal(row.actual, 'unhandled boom');
    assert.match(row.source_id, /^[a-f0-9]{64}$/);
  });
});
