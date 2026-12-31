import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInputArgs, parseRow, text } from '../lib/jsonl.mjs';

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
});

describe('text', () => {
  test('trims a string', () => {
    assert.equal(text('  a  '), 'a');
  });

  test('returns empty for a non-string', () => {
    assert.equal(text(null), '');
  });
});
