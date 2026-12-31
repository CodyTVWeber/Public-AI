import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, openSync, closeSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { readInput } from '../read-input.mjs';

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', 'read-input.mjs');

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
  const dir = mkdtempSync(join(tmpdir(), 'read-input-'));
  const file = join(dir, 'write-only.txt');
  writeFileSync(file, '');
  const fd = openSync(file, 'w');
  const source = `import { readInput } from ${JSON.stringify(mod)}; process.stdout.write(readInput({}));`;
  try {
    const got = spawnSync(process.execPath, ['--input-type=module', '-e', source], {
      encoding: 'utf8',
      stdio: [fd, 'pipe', 'pipe'],
    });
    assert.equal(got.status, 0, got.stderr);
    assert.equal(got.stdout, '');
  } finally {
    closeSync(fd);
    rmSync(dir, { recursive: true });
  }
});
