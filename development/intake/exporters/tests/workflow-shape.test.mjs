import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..', '..');
const yaml = readFileSync(join(root, '.github', 'workflows', 'intake-feeds.yml'), 'utf8');

test('intake-feeds declares workflow_call inputs and read-only permissions', () => {
  assert.match(yaml, /workflow_call:/);
  assert.match(yaml, /config_path:/);
  assert.match(yaml, /pack_ref:/);
  assert.match(yaml, /roots:/);
  assert.match(yaml, /extra_feeds_command:/);
  assert.match(yaml, /measure_command:/);
  assert.match(yaml, /contents:\s*read/);
  assert.doesNotMatch(yaml, /secrets:/);
  assert.match(yaml, /find-roots\.mjs/);
  assert.match(yaml, /run-feeds\.mjs/);
  assert.match(yaml, /intake-run\.mjs/);
  assert.match(yaml, /name:\s*intake-signals/);
});

test('Public-AI schedule caller invokes the reusable workflow', () => {
  const caller = readFileSync(join(root, '.github', 'workflows', 'intake-feeds-schedule.yml'), 'utf8');
  assert.match(caller, /uses:\s*\.\/\.github\/workflows\/intake-feeds\.yml/);
  assert.match(caller, /config_path:\s*development\/intake\/assets\/config\.consumer\.json/);
  assert.match(caller, /contents:\s*read/);
});
