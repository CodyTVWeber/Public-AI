import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { collectLogRows } from '../adapters/logs.mjs';

describe('logs adapter', () => {
  it('emits detect-window rows from GET-only project reads', async () => {
    const methods = [];
    const fetchImpl = async (input, init) => {
      methods.push(String(init?.method || 'GET').toUpperCase());
      const url = String(input);
      if (url.includes('/api-keys')) return json([{ name: 'service_role', api_key: 'role', type: 'legacy' }]);
      if (url.includes('/rest/v1/logs')) {
        return json([{ level: 'error', message: 'bucket submit failed', created_at: '2026-12-31T01:00:00.000Z' }]);
      }
      if (url.includes('/analytics/endpoints/logs')) return json({ result: [] });
      return json({}, 404);
    };
    const rows = await collectLogRows({
      token: 'pat',
      apiBase: 'https://logs.example/v1',
      restBase: 'https://project.example/rest/v1',
      project: 'proj-example',
      window: { start: '2026-12-30T00:00:00.000Z', end: '2026-12-31T00:00:00.000Z' },
      fetchImpl,
    });
    assert.equal(methods.every((method) => method === 'GET'), true);
    assert.equal(rows.some((row) => row.message === 'bucket submit failed' && row.service === 'app'), true);
  });

  it('skips app logs on an auth failure and keeps query rows', async () => {
    const fetchImpl = async (input) => {
      const url = String(input);
      if (url.includes('/api-keys')) return json({}, 401);
      if (url.includes('/analytics/endpoints/logs') && url.includes('function_logs')) {
        return json({ result: [{ level: 'error', message: 'handler failed', last_ts: '2026-12-31T01:00:00.000Z' }] });
      }
      if (url.includes('/analytics/endpoints/logs')) return json({ result: [] });
      return json({}, 404);
    };
    const rows = await collectLogRows({
      token: 'pat',
      apiBase: 'https://logs.example/v1',
      restBase: 'https://project.example/rest/v1',
      project: 'proj-example',
      window: { start: '2026-12-30T00:00:00.000Z', end: '2026-12-31T00:00:00.000Z' },
      fetchImpl,
    });
    assert.deepEqual(rows.map((row) => row.message), ['handler failed']);
  });
});

function json(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}
