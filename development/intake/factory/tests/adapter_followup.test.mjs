import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { followupText, sendFollowup } from '../adapters/followup.mjs';

describe('followup adapter', () => {
  it('includes the fingerprint in the follow-up prompt', () => {
    assert.match(followupText({ fingerprint: 'abc' }), /Fingerprint abc\./);
  });

  it('POSTs follow-up to the agent id from the ledger row', async () => {
    const fetchImpl = async (input, init) => {
      assert.match(String(input), /\/v0\/agents\/bc-2\/followup$/);
      assert.equal(init.method, 'POST');
      return { ok: true, status: 200, json: async () => ({ id: 'bc-2' }) };
    };
    assert.deepEqual(
      await sendFollowup({ agent_id: 'bc-2', fingerprint: 'fp-1' }, { token: 'agent', apiBase: 'https://agent.example', fetchImpl }),
      {},
    );
  });
});
