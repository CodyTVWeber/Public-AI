import { COLD_MAX, HOT_EVERY, WARM_EVERY, WARM_MAX } from "./ai-health_const.mjs";

export function sampleDecision(job) {
  if (job.grade === 0) return { keep: true, weight: 1 };
  if (job.count < COLD_MAX) return { keep: true, weight: 1 };
  if (job.count < WARM_MAX) return everyNth(job.count, WARM_EVERY);
  return everyNth(job.count, HOT_EVERY);
}

function everyNth(count, every) {
  return { keep: count % every === 0, weight: every };
}
