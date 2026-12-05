import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { parseJson } from '../parse-json.mjs';

describe('parseJson', () => {
  test('returns the value', () => {
    assert.deepEqual(parseJson('{"ok":true}'), { ok: true });
  });

  test('returns null when the text is not json', () => {
    assert.equal(parseJson('nope'), null);
  });
});
