import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { gate } from '../factory_gate.mjs';

const NOW = '2026-01-10T12:00:00.000Z';

describe('gate', () => {
  it('launches a queued row with no agent', () => {
    assert.equal(verdictOf(row({ status: 'queued', agent_id: null }), null), 'launch');
  });

  it('skips a running agent with fresh progress', () => {
    assert.equal(verdictOf(row(), report('running', hoursAgo(1))), 'skip-active');
  });

  it('skips an open pull request with fresh progress', () => {
    const live = { ...report('finished', hoursAgo(9)), pr: { number: 7, state: 'open', updated_at: hoursAgo(2) } };
    assert.equal(verdictOf(row({ status: 'pr-open' }), live), 'skip-active');
  });

  it('skips when liveness is unknown', () => {
    assert.equal(verdictOf(row(), null), 'skip-active');
  });

  it('waits for the deploy of a merged fix', () => {
    assert.equal(verdictOf(row({ status: 'merged' }), null), 'wait-deploy');
  });

  for (const status of ['finished', 'errored', 'missing']) {
    it(`relaunches a ${status} run with no pull request`, () => {
      assert.equal(verdictOf(row(), report(status, hoursAgo(1))), 'relaunch-dead');
    });
  }

  it('relaunches a running agent silent past the stale window', () => {
    assert.equal(verdictOf(row(), report('running', hoursAgo(5))), 'relaunch-stale');
  });

  it('keeps an agent silent inside a wider stale window', () => {
    assert.equal(gate({ row: row(), live: report('running', hoursAgo(5)), now: NOW, staleHours: 6 }), 'skip-active');
  });

  it('relaunches a stale pull request when the finding recurs', () => {
    const stale = row({ status: 'pr-open', last_seen_at: hoursAgo(1) });
    assert.equal(verdictOf(stale, openPr(hoursAgo(6))), 'relaunch-stale');
  });

  it('leaves a stale pull request waiting when the finding does not recur', () => {
    assert.equal(verdictOf(row({ status: 'pr-open' }), openPr(hoursAgo(6))), 'skip-active');
  });

  it('escalates a pull request closed without merge', () => {
    const live = { ...report('finished', hoursAgo(1)), pr: { number: 7, state: 'closed' } };
    assert.equal(verdictOf(row({ status: 'pr-open' }), live), 'escalate');
  });

  it('relaunches once when the finding returns after deploy', () => {
    assert.equal(verdictOf(deployed({ last_seen_at: hoursAgo(1) }), null), 'relaunch-once');
  });

  it('ignores a deployed fix when the finding stays quiet', () => {
    assert.equal(verdictOf(deployed({ last_seen_at: hoursAgo(30) }), null), 'skip-active');
  });

  it('escalates when the finding returns after the second deploy', () => {
    const twice = deployed({ last_seen_at: hoursAgo(1), recurred_at: hoursAgo(40) });
    assert.equal(verdictOf(twice, null), 'escalate');
  });

  it('keeps an escalated row escalated', () => {
    assert.equal(verdictOf(row({ status: 'escalated' }), null), 'escalate');
  });
});

function verdictOf(subject, live) {
  return gate({ row: subject, live, now: NOW, staleHours: 4 });
}

function deployed(patch) {
  return row({ status: 'deployed', deployed_at: hoursAgo(24), ...patch });
}

function openPr(updated) {
  return { ...report('finished', updated), pr: { number: 7, state: 'open', updated_at: updated } };
}

function row(patch = {}) {
  return { fingerprint: 'fp-1', status: 'in-flight', agent_id: 'agent-1', launched_at: hoursAgo(10), last_seen_at: hoursAgo(11), ...patch };
}

function report(status, lastActivity) {
  return { run: { status, last_activity_at: lastActivity } };
}

function hoursAgo(hours) {
  return new Date(Date.parse(NOW) - hours * 3600000).toISOString();
}
