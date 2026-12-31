import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { changedTasks, signalFromTask } from '../adapters/tracker.mjs';

describe('tracker adapter', () => {
  it('maps a workspace task into a tracker signal row', () => {
    assert.deepEqual(
      signalFromTask(
        {
          gid: '111',
          name: 'Fix login',
          notes: 'Users cannot sign in',
          permalink_url: 'https://tracker.example/111',
          modified_at: '2026-12-31T12:00:00.000Z',
          completed: false,
        },
        'ws-1',
      ),
      {
        source: 'tracker',
        kind: 'feature',
        title: 'Fix login',
        summary: 'Users cannot sign in',
        refs: ['https://tracker.example/111'],
        tier: 'pull',
        source_id: '111',
        occurred_at: '2026-12-31T12:00:00.000Z',
        actual: 'open',
        context: 'workspace ws-1',
      },
    );
  });

  it('GETs project tasks with modified_since and dedupes', async () => {
    const urls = [];
    const fetchImpl = async (input) => {
      urls.push(String(input));
      return json({ data: [{ gid: '111', name: 'One', modified_at: '2026-12-31T01:00:00.000Z' }] });
    };
    const rows = await changedTasks({
      token: 'pat',
      since: '2026-12-30T00:00:00.000Z',
      apiBase: 'https://tracker.example/api',
      workspace: 'ws-1',
      projects: ['p-1', 'p-2'],
      fetchImpl,
    });
    assert.equal(urls.length, 2);
    assert.match(urls[0], /modified_since=2026-12-30/);
    assert.match(urls[0], /^https:\/\/tracker\.example\/api\/projects\/p-1\/tasks/);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].source_id, '111');
  });
});

function json(body) {
  return { ok: true, status: 200, json: async () => body };
}
