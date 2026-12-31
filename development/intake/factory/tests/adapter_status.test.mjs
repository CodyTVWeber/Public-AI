import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { mapAgentStatus, mapPrState, statusReport } from '../adapters/status.mjs';

describe('status adapter', () => {
  it('maps agent and pull request states', () => {
    assert.equal(mapAgentStatus('RUNNING'), 'running');
    assert.equal(mapAgentStatus('FINISHED'), 'finished');
    assert.equal(mapAgentStatus('ERROR'), 'errored');
    assert.equal(mapAgentStatus(''), 'missing');
    assert.equal(mapPrState({ number: 12, state: 'open', updated_at: 't', head: { ref: 'b' } }).branch, 'b');
    assert.equal(mapPrState({ number: 12, merged_at: 'm', updated_at: 't' }).state, 'merged');
  });

  it('combines agent run status with forge pull request and CI GETs', async () => {
    const methods = [];
    const fetchImpl = async (input, init) => {
      methods.push(String(init?.method || 'GET').toUpperCase());
      const url = String(input);
      if (url.includes('/v0/agents/bc-1')) return json({ status: 'RUNNING', updatedAt: '2026-12-31T02:00:00.000Z' });
      if (url.endsWith('/pulls/9')) {
        return json({ number: 9, state: 'open', updated_at: '2026-12-31T02:05:00.000Z', head: { ref: 'cursor/fix-x' } });
      }
      if (url.includes('/commits/')) return json({ commit: { committer: { date: '2026-12-31T02:04:00.000Z' } } });
      if (url.includes('/actions/runs')) return json({ workflow_runs: [{ updated_at: '2026-12-31T02:06:00.000Z' }] });
      return json({}, 404);
    };
    const report = await statusReport(
      { agent_id: 'bc-1', pr: 9, branch: 'cursor/fix-x' },
      {
        forgeToken: 'forge',
        agentToken: 'agent',
        agentBase: 'https://agent.example',
        target: { apiBase: 'https://forge.example', owner: 'example-owner', repo: 'example-repo' },
        fetchImpl,
      },
    );
    assert.equal(methods.every((method) => method === 'GET'), true);
    assert.deepEqual(report.run, { status: 'running', last_activity_at: '2026-12-31T02:00:00.000Z' });
    assert.equal(report.pr.number, 9);
    assert.equal(report.commit_at, '2026-12-31T02:04:00.000Z');
    assert.equal(report.ci_at, '2026-12-31T02:06:00.000Z');
  });
});

function json(body, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body };
}
