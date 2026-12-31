import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { assess, applyReport } from '../factory_liveness.mjs';

const NOW = '2026-01-10T12:00:00.000Z';
const FRESH = '2026-01-10T11:00:00.000Z';
const OLD = '2026-01-10T01:00:00.000Z';
const ROW = { status: 'in-flight', agent_id: 'agent-1', launched_at: OLD };

describe('assess', () => {
  it('counts a branch commit as progress', () => {
    const live = { run: { status: 'running', last_activity_at: OLD }, commit_at: FRESH };
    assert.equal(judge(live), 'handled');
  });

  it('counts a check run as progress', () => {
    const live = { run: { status: 'running', last_activity_at: OLD }, ci_at: FRESH };
    assert.equal(judge(live), 'handled');
  });

  it('counts a launch inside the window as progress', () => {
    const live = { run: { status: 'running' } };
    assert.equal(assess({ row: { ...ROW, launched_at: FRESH }, live, now: NOW, staleHours: 4 }), 'handled');
  });

  it('reports a missing answer as unknown', () => {
    assert.equal(judge(null), 'unknown');
    assert.equal(judge({ run: { status: 'paused' } }), 'unknown');
  });

  it('reports a silent running agent as stale', () => {
    assert.equal(judge({ run: { status: 'running', last_activity_at: OLD } }), 'stale-running');
  });

  it('reports an idle open pull request as stale', () => {
    const live = { run: { status: 'finished' }, pr: { state: 'open', updated_at: OLD } };
    assert.equal(judge(live), 'stale-pr');
  });

  it('reports an errored run past progress as dead', () => {
    const live = { run: { status: 'errored' }, pr: { state: 'open', updated_at: OLD } };
    assert.equal(judge(live), 'dead');
  });
});

describe('applyReport', () => {
  it('marks an open pull request', () => {
    const got = apply({ pr: { number: 3, state: 'open', updated_at: FRESH }, branch: 'fix/one' });
    assert.deepEqual([got.status, got.pr, got.branch, got.pr_at], ['pr-open', 3, 'fix/one', NOW]);
  });

  it('marks a merged pull request', () => {
    const got = apply({ pr: { number: 3, state: 'merged' }, merged_at: FRESH });
    assert.deepEqual([got.status, got.merged_at], ['merged', FRESH]);
  });

  it('marks an observed deploy', () => {
    const got = apply({ pr: { number: 3, state: 'merged' }, deployed_at: FRESH });
    assert.deepEqual([got.status, got.deployed_at], ['deployed', FRESH]);
  });

  it('keeps the row without a report', () => {
    assert.equal(applyReport({ row: ROW, live: null, now: NOW }), ROW);
  });
});

function judge(live) {
  return assess({ row: ROW, live, now: NOW, staleHours: 4 });
}

function apply(live) {
  return applyReport({ row: ROW, live: { run: { status: 'finished' }, ...live }, now: NOW });
}
