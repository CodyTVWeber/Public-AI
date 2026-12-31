import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import { appendEvent, openLedger, writeLedger } from '../factory_ledger.mjs';
import { capSummary, mergeAndPrune } from '../factory_retention.mjs';

const NOW = '2026-03-01T00:00:00.000Z';
const OLD = '2026-01-01T00:00:00.000Z';
const RECENT = '2026-02-20T00:00:00.000Z';

describe('mergeAndPrune', () => {
  it('prunes resolved detail past the retain window and keeps a summary', () => {
    const ledger = seeded([deployedRow('old', OLD), deployedRow('recent', RECENT)]);
    mergeAndPrune(ledger, { now: NOW, retainDays: 30 });
    assert.deepEqual(Object.keys(ledger.index), ['recent']);
    assert.deepEqual(ledger.summary.old, summaryOf('old', OLD));
  });

  it('drops pruned fingerprints from the log', () => {
    const dir = stateDir();
    const ledger = seeded([deployedRow('old', OLD), deployedRow('recent', RECENT)], dir);
    writeLedger(ledger);
    mergeAndPrune(ledger, { now: NOW, retainDays: 30 });
    writeLedger(ledger);
    const log = readFileSync(join(dir, 'ledger', 'repo.jsonl'), 'utf8');
    assert.equal(log.includes('"fingerprint":"old","status":"deployed"'), false);
    assert.equal(log.includes('"event":"prune"'), true);
    assert.equal(log.includes('"fingerprint":"recent"'), true);
  });

  it('keeps unresolved rows whatever their age', () => {
    const ledger = seeded([{ fingerprint: 'open', status: 'queued', queued_at: OLD, last_seen_at: OLD }]);
    mergeAndPrune(ledger, { now: NOW, retainDays: 30 });
    assert.deepEqual(Object.keys(ledger.index), ['open']);
  });

  it('keeps a deployed row whose finding returned', () => {
    const ledger = seeded([{ ...deployedRow('back', OLD), last_seen_at: RECENT }]);
    mergeAndPrune(ledger, { now: NOW, retainDays: 30 });
    assert.deepEqual(Object.keys(ledger.index), ['back']);
  });

  it('reloads what it saved', () => {
    const dir = stateDir();
    writeLedger(seeded([deployedRow('recent', RECENT)], dir));
    assert.equal(openLedger(dir, 'repo').index.recent.status, 'deployed');
  });
});

describe('capSummary', () => {
  it('keeps 4096 rows, evicting the oldest', () => {
    const got = capSummary(summaries(4100, ''));
    assert.equal(Object.keys(got).length, 4096);
    assert.equal(got['fp-3'], undefined);
    assert.ok(got['fp-4099']);
  });

  it('stays within 512 KiB', () => {
    const got = capSummary(summaries(2000, 'x'.repeat(1000)));
    assert.ok(Buffer.byteLength(JSON.stringify(got)) <= 512 * 1024);
    assert.ok(got['fp-1999']);
    assert.equal(got['fp-0'], undefined);
  });
});

function seeded(rows, dir = stateDir()) {
  const ledger = openLedger(dir, 'repo');
  for (const row of rows) appendEvent(ledger, { row, event: 'admit', at: row.last_seen_at });
  return ledger;
}

function stateDir() {
  return mkdtempSync(join(tmpdir(), 'factory-ledger-'));
}

function deployedRow(fingerprint, at) {
  return { fingerprint, status: 'deployed', queued_at: at, deployed_at: at, last_seen_at: at, attempts: 1, pr: 5, related: [] };
}

function summaryOf(fingerprint, at) {
  return { fingerprint, first_seen: at, last_seen: at, attempts: 1, prs: [5], outcome: 'deployed', related: [] };
}

function summaries(count, filler) {
  const rows = Array.from({ length: count }, (_, at) => {
    const seen = new Date(Date.parse(OLD) + at * 1000).toISOString();
    return [`fp-${at}`, { fingerprint: `fp-${at}`, last_seen: seen, outcome: filler }];
  });
  return Object.fromEntries(rows);
}
