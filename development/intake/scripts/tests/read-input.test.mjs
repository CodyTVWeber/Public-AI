import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readInput } from '../lib/read-input.mjs';

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', 'lib', 'read-input.mjs');

function fromStdin(source) {
  return spawnSync(process.execPath, ['--input-type=module', '-e', source], {
    encoding: 'utf8',
    input: 'beta\n',
  });
}

test('returns the file when input is set', () => {
  const dir = mkdtempSync(join(tmpdir(), 'read-input-'));
  const file = join(dir, 'row.txt');
  writeFileSync(file, 'alpha\n');
  try {
    assert.equal(readInput({ input: file }), 'alpha\n');
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('throws when the file is missing', () => {
  const missing = join(tmpdir(), 'read-input-missing.txt');
  assert.throws(() => readInput({ input: missing }));
});

test('returns stdin when input is unset', () => {
  const source = `import { readInput } from ${JSON.stringify(mod)}; process.stdout.write(readInput({}));`;
  const got = fromStdin(source);
  assert.equal(got.status, 0, got.stderr);
  assert.equal(got.stdout, 'beta\n');
});

test('returns empty when stdin cannot be read', () => {
  const source = [
    'import { closeSync } from "node:fs";',
    `import { readInput } from ${JSON.stringify(mod)};`,
    'closeSync(0);',
    'process.stdout.write(readInput({}));',
  ].join('\n');
  const got = fromStdin(source);
  assert.equal(got.status, 0, got.stderr);
  assert.equal(got.stdout, '');
});
