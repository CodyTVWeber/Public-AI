import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { admitLine, ruleOf, runParser } from '../parse.mjs';

const pattern = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'intake-logs', 'pattern.json');

describe('admitLine', () => {
  test('bug form maps steps to context', () => {
    const root = tempRoot();
    try {
      const fields = admitLine(
        '{"title":"Save fails","actual":"row missing","steps":"click save"}',
        job('bug-form', root),
      );
      assert.equal(fields.source, 'bug-form');
      assert.equal(fields.context, 'click save');
      assert.equal(fields.actual, 'row missing');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('ci success is skipped and nameless failure is unparsed', () => {
    const root = tempRoot();
    try {
      const row = job('ci', root);
      assert.equal(admitLine('{"name":"unit","conclusion":"success"}', row), null);
      assert.equal(admitLine('{"conclusion":"failure"}', row), null);
      assert.match(readFileSync(join(root, '.ai/intake/unparsed/ci.jsonl'), 'utf8'), /"conclusion"/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('blank line yields null', () => {
    assert.equal(admitLine('  \n', job('ci', tempRoot())), null);
  });
});

describe('runParser', () => {
  test('unknown source exits 2', () => {
    assert.equal(exitOf(() => runParser('nope', [])), 2);
  });

  test('help exits 0 and bad flag exits 2', () => {
    assert.equal(exitOf(() => runParser('ci', ['--help'])), 0);
    assert.equal(exitOf(() => runParser('ci', ['-h'])), 0);
    assert.equal(exitOf(() => runParser('ci', ['--nope'])), 2);
  });

  test('ruleOf returns each source rule', () => {
    assert.equal(Boolean(ruleOf('bug-form')), true);
    assert.equal(Boolean(ruleOf('ci')), true);
    assert.equal(Boolean(ruleOf('logs')), true);
    assert.equal(Boolean(ruleOf('vuln')), true);
    assert.equal(Boolean(ruleOf('perf')), true);
    assert.equal(Boolean(ruleOf('deps')), true);
    assert.equal(Boolean(ruleOf('clean-code')), true);
    assert.equal(ruleOf('nope'), null);
  });

  test('vuln admits id+package and skips nothing else', () => {
    const root = tempRoot();
    try {
      const row = job('vuln', root);
      assert.equal(admitLine('{"id":"adv-example","package":"example-lib","advisory":"fix"}', row).title, 'adv-example');
      assert.equal(admitLine('{"id":"adv-example"}', row), null);
      assert.match(readFileSync(join(root, '.ai/intake/unparsed/vuln.jsonl'), 'utf8'), /adv-example/);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('perf admits past the line and skips under it', () => {
    const root = tempRoot();
    try {
      const row = job('perf', root);
      assert.equal(admitLine('{"name":"suite","value":12,"line":10}', row).title, 'suite');
      assert.equal(admitLine('{"name":"suite","value":8,"line":10}', row), null);
    } finally {
      rmSync(root, { recursive: true });
    }
  });


  test('admits a bug form onto the queue', () => {
    const root = tempRoot();
    try {
      const path = join(root, 'rows.jsonl');
      writeFileSync(
        path,
        '{"title":"Save fails","actual":"row missing","expected":"ok","desired":"ok","steps":"click","greenfield":true,"occurred_at":"2026-01-02T00:00:00Z"}\n',
      );
      const out = captureStdout(() => runParser('bug-form', ['--root', root, '--input', path, '--cursor', 't1']));
      const row = JSON.parse(out.trim());
      assert.equal(row.source, 'bug-form');
      assert.equal(row.payload.greenfield, true);
      assert.equal(row.payload.context, 'click');
      assert.equal(JSON.parse(readFileSync(join(root, '.ai/intake/signals.jsonl'), 'utf8').trim()).fingerprint, row.fingerprint);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('admits a failed check and skips success', () => {
    const root = tempRoot();
    try {
      const path = join(root, 'rows.jsonl');
      writeFileSync(
        path,
        '{"name":"unit","conclusion":"success"}\n{"name":"unit","conclusion":"failure","log_tail":"boom","occurred_at":"2026-01-03T00:00:00Z"}\n',
      );
      const out = captureStdout(() => runParser('ci', ['--root', root, '--input', path]));
      const row = JSON.parse(out.trim());
      assert.equal(row.source, 'ci');
      assert.equal(row.title, 'unit');
      assert.equal(row.payload.actual, 'boom');
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('admits a matching log and writes --out', () => {
    const root = tempRoot();
    try {
      const path = join(root, 'rows.jsonl');
      writeFileSync(path, '{"level":"error","message":"unhandled boom","service":"api"}\n{"level":"error","message":"disk"}\n');
      const out = captureStdout(() =>
        runParser('logs', ['--root', root, '--input', path, '--config', pattern, '--out', root]),
      );
      const row = JSON.parse(out.trim());
      assert.equal(row.title, 'api: unhandled boom');
      assert.equal(row.refs[0], 'message~unhandled');
      assert.equal(readdirSync(root).filter((name) => name.startsWith('signal-')).length, 1);
    } finally {
      rmSync(root, { recursive: true });
    }
  });

  test('logs use the default pattern and message-only title', () => {
    const root = tempRoot();
    try {
      const path = join(root, 'rows.jsonl');
      writeFileSync(path, '{"level":"error","message":"unhandled boom"}\n');
      const out = captureStdout(() => runParser('logs', ['--root', root, '--input', path]));
      assert.equal(JSON.parse(out.trim()).title, 'unhandled boom');
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

function job(source, root) {
  return { source, root, rule: ruleOf(source) };
}

function tempRoot() {
  return mkdtempSync(join(tmpdir(), 'parse-'));
}

function exitOf(fn) {
  return withExitTrap(fn);
}

function withExitTrap(fn) {
  const original = process.exit;
  let code = 0;
  process.exit = (value) => {
    code = value;
    throw new ExitSignal();
  };
  ignoreExit(fn);
  process.exit = original;
  return code;
}

function ignoreExit(fn) {
  try {
    fn();
  } catch (err) {
    if (!(err instanceof ExitSignal)) throw err;
  }
}

function captureStdout(fn) {
  const chunks = [];
  const original = process.stdout.write;
  process.stdout.write = (chunk) => {
    chunks.push(String(chunk));
    return true;
  };
  runAndRestoreStdout(fn, original);
  return chunks.join('');
}

function runAndRestoreStdout(fn, original) {
  try {
    fn();
  } finally {
    process.stdout.write = original;
  }
}

class ExitSignal extends Error {}
