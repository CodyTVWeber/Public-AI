import { MS_PER_MIN, SEC_PER_MIN } from "./work-telemetry_lib.mjs";

export function humanMinutes(events, config) {
  const intervals = events.map((event) => toInterval(event)).sort(byStart);
  const bursts = mergeBursts(intervals, config.bridgeGapMin * MS_PER_MIN);
  return bursts.reduce((sum, burst) => sum + paddedMinutes(burst, config), 0);
}

export function toInterval(event) {
  const start = Date.parse(event.ts);
  const durationMs = typeof event.duration_s === "number"
    ? event.duration_s * (MS_PER_MIN / SEC_PER_MIN)
    : 0;
  return { start, end: start + durationMs };
}

function mergeBursts(intervals, bridgeMs) {
  if (intervals.length === 0) return [];
  const bursts = [{ start: intervals[0].start, end: intervals[0].end }];
  for (let index = 1; index < intervals.length; index += 1) {
    absorbInterval({ bursts, interval: intervals[index], bridgeMs });
  }
  return bursts;
}

function absorbInterval(job) {
  const last = job.bursts[job.bursts.length - 1];
  if (job.interval.start <= last.end + job.bridgeMs) {
    last.end = Math.max(last.end, job.interval.end);
    return;
  }
  job.bursts.push({ start: job.interval.start, end: job.interval.end });
}

function paddedMinutes(burst, config) {
  const padBefore = config.padBeforeMin * MS_PER_MIN;
  const padAfter = config.padAfterMin * MS_PER_MIN;
  const spanMs = (burst.end + padAfter) - (burst.start - padBefore);
  const minutes = spanMs / MS_PER_MIN;
  return Math.max(minutes, config.minBurstMin);
}

function byStart(left, right) {
  return left.start - right.start;
}
