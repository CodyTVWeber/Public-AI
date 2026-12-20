import { parseMarker } from "./ai-health_marker.mjs";
import { sampleDecision } from "./ai-health_sample.mjs";
import { appendEvent, hashSession, rollingCount } from "./ai-health_store.mjs";

export function collectMarker(job) {
  const marker = parseMarker(job.marker);
  if (!marker) return { kept: false, reason: "invalid" };
  const count = rollingCount(job.home, marker.slug, job.nowMs);
  const sample = sampleDecision({ grade: marker.grade, count });
  if (!sample.keep) return { kept: false, reason: "sampled-out", count };
  appendEvent(job.home, eventOf({ home: job.home, marker, weight: sample.weight, nowMs: job.nowMs }));
  return { kept: true, weight: sample.weight, count };
}

function eventOf(job) {
  return {
    slug: job.marker.slug,
    grade: job.marker.grade,
    tag: job.marker.tag,
    session: hashSession(job.home, job.marker.session),
    weight: job.weight,
    at: job.nowMs || Date.now(),
  };
}
