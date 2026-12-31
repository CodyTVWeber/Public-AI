import { test } from 'node:test';
import assert from 'node:assert/strict';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const here = dirname(fileURLToPath(import.meta.url));
const harvest = join(here, '..', 'harvest.mjs');
const fixture = join(here, 'fixtures', 'harvest', 'noise-and-human.jsonl');

function run(lines, args = []) {
  const input = lines.map((line) => (typeof line === 'string' ? line : JSON.stringify(line))).join('\n');
  const result = spawnSync('node', [harvest, ...args], { input, encoding: 'utf8' });
  const hits = result.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  return { status: result.status, hits };
}

function failedTool(text) {
  return user([{ type: 'tool_result', content: [{ type: 'text', text }], is_error: true }]);
}

function user(content, extra = {}) {
  return { type: 'user', ...extra, message: { role: 'user', content } };
}

test('flags user correction, frustration, and preference', () => {
  const { status, hits } = run([user('No, use the other branch. You did this again. Always fetch first.')]);
  assert.equal(status, 0);
  assert.deepEqual(hits.map((hit) => hit.kind), ['correction', 'frustration', 'preference']);
  assert.equal(hits[0].turn, 1);
});

test('flags denied tool call without a duplicate error kind', () => {
  const { hits } = run([failedTool("The user doesn't want to proceed with this tool use.")]);
  assert.deepEqual(hits.map((hit) => hit.kind), ['denied']);
});

test('flags failed hook and plain tool error', () => {
  const { hits } = run([
    failedTool('pre-commit hook failed: privacy pattern matched'),
    failedTool('command not found: some-cli'),
  ]);
  assert.deepEqual(hits.map((hit) => [hit.turn, hit.kind]), [[1, 'hook'], [1, 'error'], [2, 'error']]);
});

test('ignores assistant text, bad json, and quiet turns', () => {
  const { status, hits } = run([
    { type: 'assistant', message: { role: 'assistant', content: [{ type: 'text', text: 'No, wrong again' }] } },
    'not json',
    user('Thanks, looks good.'),
  ]);
  assert.equal(status, 0);
  assert.deepEqual(hits, []);
});

test('clips long excerpts', () => {
  const { hits } = run([user(`No ${'x'.repeat(500)}`)]);
  assert.ok(hits[0].excerpt.endsWith('...'));
  assert.ok(hits[0].excerpt.length < 300);
});

test('unknown flag exits 2', () => {
  assert.equal(run([], ['--bogus']).status, 2);
});

test('flags disagreement and rework on user turns', () => {
  const split = run([user('I disagree with that split.')]);
  const again = run([user('Do it again.')]);
  assert.deepEqual(split.hits.map((hit) => hit.kind), ['disagreement']);
  assert.deepEqual(again.hits.map((hit) => hit.kind), ['rework']);
});

test('thanks-only turn stays quiet', () => {
  const { hits } = run([user('Thanks, that works.')]);
  assert.deepEqual(hits, []);
});

test('fixture noise stays quiet and human correction still harvests', () => {
  const result = spawnSync('node', [harvest, fixture], { encoding: 'utf8' });
  assert.equal(result.status, 0);
  const hits = result.stdout.split('\n').filter(Boolean).map((line) => JSON.parse(line));
  assert.deepEqual(
    hits.map((hit) => [hit.turn, hit.kind]),
    [
      [7, 'correction'],
      [7, 'frustration'],
      [7, 'preference'],
      [8, 'disagreement'],
    ],
  );
});

test('bare always or never in a routine prompt does not preference', () => {
  const { hits } = run([user('Please ship the change. Never push to main unless asked.')]);
  assert.deepEqual(hits.map((hit) => hit.kind), []);
});

test('start over alone is not rework', () => {
  const { hits } = run([user('When the list is empty, start over from the top.')]);
  assert.deepEqual(hits, []);
});
