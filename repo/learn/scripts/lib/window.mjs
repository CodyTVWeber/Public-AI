const DAY_MS = 86400000;
const DAYS_PER_WEEK = 7;
const HOURS_PER_DAY = 24;
const CADENCE_WINDOW = { daily: '1d', weekly: '7d' };
export const CADENCES = Object.keys(CADENCE_WINDOW);

export function windowForCadence(cadence, window) {
  if (window) return window;
  return CADENCE_WINDOW[cadence] || CADENCE_WINDOW.daily;
}

export function windowRange(asOf, spec) {
  const span = windowMs(spec);
  const end = Date.parse(asOf);
  if (span == null || Number.isNaN(end)) return null;
  return { start: new Date(end - span).toISOString(), end: new Date(end).toISOString(), spec };
}

export function inWindow(occurredAt, range) {
  if (!occurredAt) return true;
  const stamp = Date.parse(occurredAt);
  if (Number.isNaN(stamp)) return true;
  return stamp >= Date.parse(range.start) && stamp <= Date.parse(range.end);
}

export function windowMs(spec) {
  const raw = String(spec || '').trim().toLowerCase();
  if (CADENCE_WINDOW[raw]) return windowMs(CADENCE_WINDOW[raw]);
  const match = raw.match(/^(\d+)([dwh])$/);
  if (!match) return null;
  return spanMs(Number(match[1]), match[2]);
}

function spanMs(count, unit) {
  if (unit === 'd') return count * DAY_MS;
  if (unit === 'w') return count * DAYS_PER_WEEK * DAY_MS;
  return count * (DAY_MS / HOURS_PER_DAY);
}
