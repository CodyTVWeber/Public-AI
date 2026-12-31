import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { launchAgent, spawnBody } from '../adapters/spawn.mjs';

const JOB = {
  apiBase: 'https://agent.example',
  repository: 'https://forge.example/example-owner/example-repo',
  ref: 'main',
  model: 'example-model',
  fast: false,
};

describe('spawn adapter', () => {
  it('builds a launch body from consumer model and repository keys', () => {
    assert.deepEqual(spawnBody({ prompt: 'Fix fingerprint abc', branch: 'cursor/fix-abc' }, JOB), {
      prompt: { text: 'Fix fingerprint abc' },
      model: { id: 'example-model', params: [{ id: 'fast', value: 'false' }] },
      source: { repository: JOB.repository, ref: 'main' },
      target: { autoCreatePr: true, branchName: 'cursor/fix-abc' },
    });
  });

  it('POSTs the runner prompt and returns agent_id plus branch', async () => {
    const fetchImpl = async (_input, init) => {
      assert.equal(init.method, 'POST');
      assert.equal(JSON.parse(init.body).prompt.text, 'do the work');
      return { ok: true, status: 200, json: async () => ({ agent: { id: 'bc-9', target: { branchName: 'cursor/factory-9' } } }) };
    };
    const started = await launchAgent({ prompt: 'do the work' }, { ...JOB, token: 'agent', fetchImpl });
    assert.deepEqual(started, { agent_id: 'bc-9', branch: 'cursor/factory-9' });
  });
});
