import { test } from 'node:test';
import assert from 'node:assert/strict';
import { prCommentBody, stageSummaryMarkdown } from './report.mjs';

test('summary lists each stage result', () => {
  const text = stageSummaryMarkdown([{ name: 'smoke', ok: false, durationMs: 1500, detail: 'down' }]);
  assert.match(text, /smoke/);
  assert.match(text, /fail/);
});

test('empty stages, a pass row, and a missing duration still render', () => {
  assert.match(stageSummaryMarkdown(null), /\(none\)/);
  const text = stageSummaryMarkdown([
    { name: 'deploy', ok: true, durationMs: null, detail: 'live | ok' },
    { name: 'health', ok: true, durationMs: Number.NaN, detail: '' },
  ]);
  assert.match(text, /pass/);
  assert.match(text, /live \\\| ok/);
});

test('a pass comment omits ping and signal', () => {
  const body = prCommentBody({
    ok: true,
    sha: 'abc1234',
    stages: [{ name: 'smoke', ok: true, durationMs: 10, detail: 'ok' }],
  });
  assert.match(body, /pass/);
  assert.doesNotMatch(body, /Signal:/);
});

test('a failed comment names the signal and a revert PR when present', () => {
  const body = prCommentBody({
    ok: false,
    sha: 'abc1234',
    pingLogin: 'owner',
    stages: [{ name: 'smoke', ok: false, durationMs: 10, detail: 'down' }],
    signal: 'deadbeef',
    revertUrl: 'https://example.test/pr/9',
  });
  assert.match(body, /fail/);
  assert.match(body, /deadbeef/);
  assert.match(body, /revert PR/);
  assert.match(body, /example\.test\/pr\/9/);
});
