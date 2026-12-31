import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { chicagoDay, isDue } from '../factory_schedule.mjs';

const BEFORE_FOUR = '2026-01-10T09:30:00.000Z';
const AFTER_FOUR = '2026-01-10T10:05:00.000Z';
const YESTERDAY_RUN = '2026-01-09T10:05:00.000Z';

describe('isDue', () => {
  it('runs hourly once per clock hour', () => {
    assert.equal(due('hourly', '2026-01-10T09:59:00.000Z', AFTER_FOUR), true);
    assert.equal(due('hourly', '2026-01-10T10:01:00.000Z', AFTER_FOUR), false);
  });

  for (const tag of ['daily@4', 'daily@04']) {
    it(`runs ${tag} at 4 AM Chicago time`, () => {
      assert.equal(due(tag, YESTERDAY_RUN, BEFORE_FOUR), false);
      assert.equal(due(tag, YESTERDAY_RUN, AFTER_FOUR), true);
    });
  }

  it('follows daylight saving for 4 AM', () => {
    assert.equal(due('daily@4', '2026-07-09T09:05:00.000Z', '2026-07-10T09:05:00.000Z'), true);
  });

  it('runs weekly on the named day', () => {
    assert.equal(due('weekly@sat', '2026-01-03T12:00:00.000Z', '2026-01-09T12:00:00.000Z'), false);
    assert.equal(due('weekly@sat', '2026-01-03T12:00:00.000Z', '2026-01-10T12:00:00.000Z'), true);
  });

  it('runs monthly on the last day of a short month', () => {
    assert.equal(due('monthly@31', '2026-02-01T12:00:00.000Z', '2026-02-27T12:00:00.000Z'), false);
    assert.equal(due('monthly@31', '2026-02-01T12:00:00.000Z', '2026-02-28T12:00:00.000Z'), true);
  });

  it('runs a tag that never ran', () => {
    assert.equal(due('daily@4', undefined, BEFORE_FOUR), true);
  });

  it('slows hourly to 4 AM daily in maintenance', () => {
    assert.equal(due('hourly', YESTERDAY_RUN, BEFORE_FOUR, 'maintenance'), false);
    assert.equal(due('hourly', YESTERDAY_RUN, AFTER_FOUR, 'maintenance'), true);
  });

  it('runs only weekly and monthly when quiet', () => {
    assert.equal(due('hourly', undefined, AFTER_FOUR, 'quiet'), false);
    assert.equal(due('daily@4', undefined, AFTER_FOUR, 'quiet'), false);
    assert.equal(due('weekly@sat', undefined, AFTER_FOUR, 'quiet'), true);
  });
});

describe('chicagoDay', () => {
  it('rolls the day at Chicago midnight', () => {
    assert.equal(chicagoDay('2026-01-10T05:59:00.000Z'), '2026-01-09');
  });
});

function due(tag, ...[lastRun, now, level = 'active']) {
  return isDue({ tag, lastRun, now, level });
}
