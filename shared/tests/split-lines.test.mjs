import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { splitLines } from '../split-lines.mjs';

describe('splitLines', () => {
  test('drops a trailing empty line', () => {
    assert.deepEqual(splitLines('a\r\nb\n'), ['a', 'b']);
  });

  test('keeps a file with no trailing break', () => {
    assert.deepEqual(splitLines('a\nb'), ['a', 'b']);
  });
});
