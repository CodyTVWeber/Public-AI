import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFileArgs } from '../parse-file-args.mjs';

describe('parseFileArgs', () => {
  test('-h sets help', () => {
    assert.deepEqual(parseFileArgs(['-h']), { help: true });
  });

  test('--help sets help', () => {
    assert.deepEqual(parseFileArgs(['--help']), { help: true });
  });

  test('keeps the first positional path', () => {
    assert.deepEqual(parseFileArgs(['notes.md']), { file: 'notes.md' });
  });

  test('keeps a path beside help', () => {
    assert.deepEqual(parseFileArgs(['-h', 'notes.md']), { help: true, file: 'notes.md' });
  });

  test('marks a second positional bad', () => {
    assert.deepEqual(parseFileArgs(['a.md', 'b.md']), { file: 'a.md', bad: true });
  });

  test('marks a dash flag bad', () => {
    assert.deepEqual(parseFileArgs(['--input']), { bad: true });
  });

  test('returns no flags when argv is empty', () => {
    assert.deepEqual(parseFileArgs([]), {});
  });
});
