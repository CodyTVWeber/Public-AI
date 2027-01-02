import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fingerprintOf, KINDS, problems, signal, TIERS } from '../../signal.mjs';
const here = dirname(fileURLToPath(import.meta.url));
const scripts = join(here, '..');
const check = join(scripts, 'check-signal.mjs');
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
    actual: 'missing',
  };
}

describe('intake boundary', () => {
  test('scripts keep only signal admission CLIs', () => {
    const names = readdirSync(scripts).filter((name) => name.endsWith('.mjs')).sort();
    assert.deepEqual(names, [
      'check-signal.mjs',
      'intake-pull.mjs',
      'intake-push.mjs',
      'intake-run.mjs',
      'intake-webhook.mjs',
    ]);
  });

  test('write-issue and route-issue are gone', () => {
    assert.equal(existsSync(join(scripts, 'write-issue.mjs')), false);
    assert.equal(existsSync(join(scripts, 'route-issue.mjs')), false);
  });
});

describe('signal pin', () => {
  test('kinds and tiers are the closed lists', () => {
    assert.deepEqual(KINDS, ['bug', 'feature', 'chore', 'security', 'debt']);
    assert.deepEqual(TIERS, ['push', 'pull', 'parse', 'ai']);
  });

  test('builds fingerprint from source, source_id, and normalized title', () => {
    const row = signal(bugForm());
    const expect = createHash('sha256').update(['bug-form', 'abc', 'save fails'].join('\n')).digest('hex');
    assert.equal(row.fingerprint, expect);
    assert.equal(fingerprintOf(row), expect);
    assert.equal(row.source, 'bug-form');
    assert.equal(row.kind, 'bug');
    assert.equal(row.payload.actual, 'missing');
  });

  test('rejects an empty source and an empty title', () => {
    assert.deepEqual(problems({ ...bugForm(), source: '' }), ['source']);
    assert.deepEqual(problems({ ...bugForm(), title: '  ' }), ['title']);
  });

  test('ai tier requires why_no_script', () => {
    assert.deepEqual(problems({ ...bugForm(), tier: 'ai' }), ['why_no_script']);
    assert.deepEqual(problems({ ...bugForm(), tier: 'ai', why_no_script: 'no parser' }), []);
  });
});

describe('check-signal pin', () => {
  test('admits a valid signal onto the queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'admit-'));
    try {
      const got = run({ script: check, args: ['--root', root], input: `${JSON.stringify(bugForm())}\n` });
      assert.equal(got.status, 0);
      assert.equal(got.stdout, '{"ok":true}\n');
      const row = JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim());
      assert.equal(row.title, 'Save fails');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('help exits 0 and a bad flag exits 2', () => {
    assert.equal(run({ script: check, args: ['--help'] }).status, 0);
    assert.equal(run({ script: check, args: ['--nope'] }).status, 2);
    assert.equal(run({ script: check, args: ['--root'] }).status, 2);
  });
  test('rejects an empty title', () => {
    const root = mkdtempSync(join(tmpdir(), 'reject-'));
    try {
      const got = run({
        script: check,
        args: ['--root', root],
        input: `${JSON.stringify({ ...bugForm(), title: '' })}\n`,
      });
      assert.equal(got.status, 1);
      assert.match(got.stderr, /title/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('reads a signal from FILE', () => {
    const root = mkdtempSync(join(tmpdir(), 'file-'));
    const path = join(root, 'signal.json');
    try {
      writeFileSync(path, `${JSON.stringify(bugForm())}\n`);
      const got = run({ script: check, args: ['--root', root, path] });
      assert.equal(got.status, 0);
      assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).title, 'Save fails');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('writes the queue path named by --queue', () => {
    const root = mkdtempSync(join(tmpdir(), 'queue-'));
    const path = join(root, 'named.jsonl');
    try {
      const got = run({
        script: check,
        args: ['--queue', path],
        input: `${JSON.stringify(bugForm())}\n`,
      });
      assert.equal(got.status, 0);
      assert.equal(JSON.parse(readFileSync(path, 'utf8').trim()).title, 'Save fails');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('a duplicate fingerprint updates the queued signal', () => {
    const root = mkdtempSync(join(tmpdir(), 'seen-'));
    try {
      const first = run({ script: check, args: ['--root', root], input: `${JSON.stringify(bugForm())}\n` });
      const second = run({
        script: check,
        args: ['--root', root],
        input: `${JSON.stringify({ ...bugForm(), actual: 'still missing' })}\n`,
      });
      const lines = readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim().split('\n');
      assert.equal(first.status, 0);
      assert.equal(second.status, 0);
      assert.equal(lines.length, 1);
      assert.equal(JSON.parse(lines[0]).payload.actual, 'still missing');
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe('sub-intake pin', () => {
  test('bug form prints payload actual and context', () => {
    const root = mkdtempSync(join(tmpdir(), 'bug-'));
    try {
      const got = run({
        script: bug,
        args: ['--root', root],
        input: '{"title":"Save fails","expected":"row appears","actual":"row missing","desired":"row appears","steps":"click save"}\n',
      });
      const row = JSON.parse(got.stdout.trim());
      assert.equal(got.status, 0);
      assert.equal(row.source, 'bug-form');
      assert.equal(row.kind, 'bug');
      assert.equal(row.payload.actual, 'row missing');
      assert.equal(row.payload.context, 'click save');
      assert.match(row.payload.source_id, /^[a-f0-9]{64}$/);
      assert.match(row.fingerprint, /^[a-f0-9]{64}$/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('failed check prints ci title and log tail', () => {
    const root = mkdtempSync(join(tmpdir(), 'ci-'));
    try {
      const got = run({
        script: ci,
        args: ['--root', root],
        input: '{"name":"unit","conclusion":"failure","log_tail":"assert equal"}\n',
      });
      const row = JSON.parse(got.stdout.trim());
      assert.equal(row.source, 'ci');
      assert.equal(row.title, 'unit');
      assert.equal(row.payload.actual, 'assert equal');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('matching error log prints logs title and source_id', () => {
    const root = mkdtempSync(join(tmpdir(), 'logs-'));
    try {
      const got = run({
        script: logs,
        args: ['--config', pattern, '--root', root],
        input: '{"level":"error","message":"unhandled boom","service":"api"}\n',
      });
      const row = JSON.parse(got.stdout.trim());
      assert.equal(row.source, 'logs');
      assert.equal(row.title, 'api: unhandled boom');
      assert.equal(row.payload.actual, 'unhandled boom');
      assert.match(row.payload.source_id, /^[a-f0-9]{64}$/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});
