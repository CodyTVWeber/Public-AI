import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseYaml, YamlError } from './automations_parse-yaml.mjs';

function rejects(text, pattern) {
  assert.throws(() => parseYaml(text), (err) => err instanceof YamlError && pattern.test(err.message));
}

describe('parseYaml scalars', () => {
  it('reads booleans, null, integers, decimals, and strings', () => {
    const value = parseYaml('a: true\nb: false\nc: null\nd: ~\ne: 12\nf: -3\ng: 1.5\nh: text here\n');
    assert.deepEqual(value, { a: true, b: false, c: null, d: null, e: 12, f: -3, g: 1.5, h: 'text here' });
  });

  it('keeps yes, on, and 0755 as strings', () => {
    assert.deepEqual(parseYaml('a: yes\nb: on\nc: 0755\n'), { a: 'yes', b: 'on', c: '0755' });
  });

  it('reads double and single quoted strings', () => {
    assert.deepEqual(parseYaml('a: "x: y # z"\nb: \'it\'\'s # ok\'\n'), { a: 'x: y # z', b: "it's # ok" });
  });

  it('keeps a plain cron string', () => {
    assert.deepEqual(parseYaml('a: 30 9 * * *\n'), { a: '30 9 * * *' });
  });

  it('ignores comments and blank lines', () => {
    assert.deepEqual(parseYaml('# top\n\na: 1 # trailing\n'), { a: 1 });
  });
});

describe('parseYaml collections', () => {
  it('reads nested mappings', () => {
    assert.deepEqual(parseYaml('a:\n  b:\n    c: 1\n  d: 2\n'), { a: { b: { c: 1 }, d: 2 } });
  });

  it('reads sequences of scalars', () => {
    assert.deepEqual(parseYaml('a:\n  - x\n  - 2\n  - "y"\n'), { a: ['x', 2, 'y'] });
  });

  it('reads sequences of mappings', () => {
    const value = parseYaml('a:\n  - k: 1\n    m: two\n  - k: 3\n');
    assert.deepEqual(value, { a: [{ k: 1, m: 'two' }, { k: 3 }] });
  });

  it('reads flow lists, empty lists, and empty maps', () => {
    assert.deepEqual(parseYaml('a: [x, "y, z", 3]\nb: []\nc: {}\n'), { a: ['x', 'y, z', 3], b: [], c: {} });
  });

  it('reads a key with no value as null', () => {
    assert.deepEqual(parseYaml('a:\nb: 1\n'), { a: null, b: 1 });
  });

  it('reads CRLF line endings', () => {
    assert.deepEqual(parseYaml('a: 1\r\nb:\r\n  - x\r\n'), { a: 1, b: ['x'] });
  });
});

describe('parseYaml rejects', () => {
  it('a duplicate key', () => rejects('a: 1\na: 2\n', /duplicate key a/));
  it('an anchor or alias', () => rejects('a: &x 1\n', /unsupported/));
  it('an unquoted value starting with a star', () => rejects('a: */5 * * * *\n', /quote it/));
  it('a block scalar', () => rejects('a: |\n  text\n', /unsupported/));
  it('a tab indent', () => rejects('a:\n\tb: 1\n', /tab/));
  it('a document marker', () => rejects('---\na: 1\n', /document markers/));
  it('a flow map with entries', () => rejects('a: {b: 1}\n', /unsupported|quote/));
  it('a nested flow list', () => rejects('a: [[1]]\n', /unsupported/));
  it('a colon-space inside a plain value', () => rejects('a: b: c\n', /quote values/));
  it('a prototype key', () => rejects('__proto__: 1\n', /not allowed/));
  it('a bad indent', () => rejects('a: 1\n  b: 2\n', /indentation/));
  it('an empty document', () => rejects('# only a comment\n', /empty/));
  it('an unterminated quote', () => rejects('a: "oops\n', /double-quoted/));
});
