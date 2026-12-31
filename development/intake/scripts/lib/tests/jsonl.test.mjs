import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRow, text } from '../jsonl.mjs';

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

describe('text', () => {
  test('trims a string', () => {
    assert.equal(text('  a  '), 'a');
  });

  test('returns empty for a non-string', () => {
    assert.equal(text(null), '');
  });
});
