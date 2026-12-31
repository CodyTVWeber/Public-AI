import { append, queuePath } from "../../development/intake/signal.mjs";
import { failingSignals } from "./ai-health_sweep_issue.mjs";

export function appendFailingSignals(job) {
  const rows = failingSignals(job.checks || []);
  const path = queuePath(job.root);
  const stored = [];
  for (const row of rows) {
    const result = append(path, withPullTier(row));
    if (result.ok) stored.push(result.row);
  }
  return { path, count: stored.length, rows: stored };
}

function withPullTier(row) {
  if (row.tier) return row;
  return { ...row, tier: "parse" };
}
