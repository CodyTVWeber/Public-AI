import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const mod = join(dirname(fileURLToPath(import.meta.url)), '..', 'exit-usage.mjs');

test('writes the message and exits 2', () => {
  const source = `import { exitUsage } from ${JSON.stringify(mod)}; exitUsage('bad args');`;
  const got = spawnSync(process.execPath, ['--input-type=module', '-e', source], { encoding: 'utf8' });
  assert.equal(got.status, 2);
  assert.equal(got.stderr, 'bad args\n');
});
