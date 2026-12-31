import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { capsFor, emptyCaps, reserve } from '../factory_caps.mjs';

const DAY = '2026-01-10';

describe('reserve', () => {
  it('stops a repo at three pull requests a day', () => {
    const results = reserveMany('one', ['a', 'b', 'c', 'd']);
    assert.deepEqual(results.map((got) => got.ok), [true, true, true, false]);
    assert.equal(results[3].reason, 'repo-prs');
  });

  it('stops a repo at six runs a day', () => {
    const results = reserveMany('one', Array(7).fill('a'));
    assert.equal(results[5].ok, true);
    assert.equal(results[6].reason, 'repo-runs');
  });

  it('stops all repos at five pull requests a day', () => {
    let caps = emptyCaps(DAY);
    const oks = [['one', 'a'], ['one', 'b'], ['one', 'c'], ['two', 'd'], ['two', 'e'], ['two', 'f']].map(([repo, fp]) => {
      const got = reserve({ caps, repo, row: { fingerprint: fp }, day: DAY });
      caps = got.caps;
      return got.ok;
    });
    assert.deepEqual(oks, [true, true, true, true, true, false]);
  });

  it('stops all repos at ten runs a day', () => {
    let caps = emptyCaps(DAY);
    const repos = ['one', 'two'].flatMap((repo) => Array(6).fill(repo));
    const reasons = repos.map((repo) => {
      const got = reserve({ caps, repo, row: { fingerprint: 'a', pr: 1 }, day: DAY });
      caps = got.caps;
      return got.ok ? '' : got.reason;
    });
    assert.equal(reasons.filter(Boolean).join(), 'total-runs,total-runs');
  });

  it('charges no pull request slot when the row already has one', () => {
    const got = reserve({ caps: emptyCaps(DAY), repo: 'one', row: { fingerprint: 'a', pr: 4 }, day: DAY });
    assert.deepEqual(got.caps.repos.one, { runs: 1, prs: [] });
  });

  it('resets on a new day', () => {
    const full = reserveMany('one', ['a', 'b', 'c']).at(-1).caps;
    const got = reserve({ caps: full, repo: 'one', row: { fingerprint: 'd' }, day: '2026-01-11' });
    assert.equal(got.ok, true);
  });
});

describe('capsFor', () => {
  it('lets a repo override its own limit', () => {
    assert.deepEqual(capsFor({ caps: { prs: 1 } }), { prs: 1, runs: 6 });
  });
});

function reserveMany(repo, fingerprints) {
  let caps = emptyCaps(DAY);
  return fingerprints.map((fingerprint) => {
    const got = reserve({ caps, repo, row: { fingerprint }, day: DAY });
    caps = got.caps;
    return got;
  });
}
