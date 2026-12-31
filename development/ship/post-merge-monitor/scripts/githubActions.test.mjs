import { test } from 'node:test';
import assert from 'node:assert/strict';
import { commentOnMergedPr, findMergedPullNumber, openMonitorRevertPr } from './githubActions.mjs';

test('findMergedPullNumber returns the first pull number', async () => {
  const number = await findMergedPullNumber({
    repo: 'example/app',
    sha: 'abc',
    token: 't',
    fetch: async () => ({ ok: true, status: 200, json: async () => [{ number: 9 }] }),
  });
  assert.equal(number, 9);
});

test('findMergedPullNumber returns null on 404', async () => {
  const number = await findMergedPullNumber({
    repo: 'example/app',
    sha: 'abc',
    token: 't',
    fetch: async () => ({ ok: false, status: 404, json: async () => ({}) }),
  });
  assert.equal(number, null);
});

test('commentOnMergedPr skips when no pull matches', async () => {
  const result = await commentOnMergedPr({
    repo: 'example/app',
    sha: 'abc',
    token: 't',
    ok: false,
    stages: [],
    fetch: async () => ({ ok: true, status: 200, json: async () => [] }),
  });
  assert.equal(result.commented, false);
});

test('findMergedPullNumber throws on a non-404 error', async () => {
  await assert.rejects(
    () => findMergedPullNumber({
      repo: 'example/app',
      sha: 'abc',
      token: 't',
      fetch: async () => ({ ok: false, status: 500, json: async () => ({}) }),
    }),
    /pulls failed/,
  );
});

test('commentOnMergedPr throws when the comment post fails', async () => {
  await assert.rejects(
    () => commentOnMergedPr({
      repo: 'example/app',
      sha: 'abc',
      token: 't',
      ok: false,
      stages: [],
      fetch: async (url) => {
        if (String(url).includes('/pulls')) {
          return { ok: true, status: 200, json: async () => [{ number: 3 }] };
        }
        return { ok: false, status: 500, json: async () => ({}) };
      },
    }),
    /PR comment failed/,
  );
});

test('findMergedPullNumber returns null when the payload is not a list', async () => {
  const number = await findMergedPullNumber({
    repo: 'example/app',
    sha: 'abc',
    token: 't',
    fetch: async () => ({ ok: true, status: 200, json: async () => ({}) }),
  });
  assert.equal(number, null);
});

test('commentOnMergedPr posts the signal body', async () => {
  const calls = [];
  const result = await commentOnMergedPr({
    repo: 'example/app',
    sha: 'abc',
    token: 't',
    ok: false,
    stages: [],
    signal: 'deadbeef',
    fetch: async (url, init) => {
      calls.push({ url, init });
      if (String(url).includes('/pulls')) {
        return { ok: true, status: 200, json: async () => [{ number: 3 }] };
      }
      return { ok: true, status: 201, json: async () => ({}) };
    },
  });
  assert.equal(result.commented, true);
  assert.match(calls[1].init.body, /deadbeef/);
});

test('openMonitorRevertPr creates when the decision opens', async () => {
  const result = await openMonitorRevertPr({
    monitorFailed: true,
    sha: 'abc1234',
    reason: 'smoke down',
    createRevertPr: async (payload) => {
      assert.match(payload.title, /Revert merge/);
      return { url: 'https://example.test/pr/2', number: 2 };
    },
  });
  assert.equal(result.opened, true);
  assert.equal(result.url, 'https://example.test/pr/2');
});

test('openMonitorRevertPr skips when already open', async () => {
  const result = await openMonitorRevertPr({
    monitorFailed: true,
    sha: 'abc1234',
    alreadyOpen: true,
    createRevertPr: async () => {
      throw new Error('must not create');
    },
  });
  assert.equal(result.opened, false);
});
