import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseInputArgs, parseRow, text } from '../jsonl.mjs';

const ci = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', 'intake-ci', 'scripts', 'intake-ci.mjs');

describe('parseInputArgs', () => {
  test('keeps --input', () => {
    assert.deepEqual(parseInputArgs(['--input', 'row.json']), { input: 'row.json' });
  });

  test('keeps --cursor and --root', () => {
    assert.deepEqual(parseInputArgs(['--cursor', 't1', '--root', '/tmp/x']), {
      cursor: 't1',
      root: '/tmp/x',
    });
  });

  test('marks a positional bad', () => {
    assert.deepEqual(parseInputArgs(['row.json']), { bad: true });
  });
});

describe('parseRow', () => {
  test('returns null for a blank line', () => {
    assert.equal(parseRow(''), null);
  });

  test('returns the object', () => {
    assert.deepEqual(parseRow('{"title":"a"}'), { title: 'a' });
  });

  test('returns null for invalid json', () => {
    assert.equal(parseRow('not-json'), null);
  });
});

describe('runJsonl', () => {
  test('help exits 0 and a bad flag exits 2', () => {
    assert.equal(spawnSync(process.execPath, [ci, '--help'], { encoding: 'utf8' }).status, 0);
    assert.equal(spawnSync(process.execPath, [ci, '--nope'], { encoding: 'utf8' }).status, 2);
  });

  test('a blank line prints nothing and a bad line goes to unparsed', () => {
    const root = mkdtempSync(join(tmpdir(), 'jsonl-'));
    try {
      const blank = spawnSync(process.execPath, [ci, '--root', root], { encoding: 'utf8', input: '\n' });
      assert.equal(blank.status, 0);
      assert.equal(blank.stdout, '');
      const bad = spawnSync(process.execPath, [ci, '--root', root], { encoding: 'utf8', input: 'not-json\n' });
      assert.equal(bad.status, 0);
      assert.equal(bad.stdout, '');
      const path = join(root, '.ai/intake/unparsed/ci.jsonl');
      assert.equal(existsSync(path), true);
      assert.equal(readFileSync(path, 'utf8').trim(), 'not-json');
    } finally {
      rmSync(root, { recursive: true });
    }
  });
});

describe('text', () => {
  test('trims a string', () => {
    assert.equal(text('  a  '), 'a');
  });

  test('returns empty for a non-string', () => {
    assert.equal(text(null), '');
  });
});
