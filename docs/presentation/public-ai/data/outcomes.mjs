import { queuePath, readQueue } from "../../../../development/intake/signal.mjs";
import { fetchMergedPulls } from "../../../../shared/repo-issues/fetch.mjs";

export async function buildOutcomes(job = {}) {
  const loaded = await fetchMergedPulls({
    root: job.root,
    repo: job.repo,
    token: job.token,
    fetchImpl: job.fetchImpl,
  });
  if (!loaded.ok) return unavailable(loaded.reason || "api unreachable");
  const merged = pullsInWindow(loaded.pulls, job.window);
  return {
    leadTimeHours: leadTimeHours(merged),
    postMergeDefects: postMergeDefects(signalsOf(job), merged),
    reason: null,
  };
}

export function leadTimeHours(pulls) {
  const hours = (pulls || []).map(durationHours).filter((value) => value !== null);
  return {
    count: hours.length,
    median: roundHours(median(hours)),
    p90: roundHours(percentile(hours, P90)),
  };
}

export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2) return sorted[mid];
  return (sorted[mid - 1] + sorted[mid]) / 2;
}

export function percentile(values, pct) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((pct / 100) * sorted.length) - 1;
  return sorted[Math.max(0, rank)];
}

function postMergeDefects(signals, pulls) {
  const linked = signals.filter((row) => linksMergedPull(row, pulls));
  const count = linked.length;
  const merged = pulls.length;
  return { count, perMergedPr: merged ? count / merged : null };
}

function signalsOf(job) {
  if (Array.isArray(job.signals)) return job.signals;
  return readQueue(job.signalsPath || queuePath(job.root || "."));
}

function pullsInWindow(pulls, window) {
  return (pulls || []).filter((pull) => inWindow(pull.merged_at, window));
}

function inWindow(iso, window) {
  if (!window?.firstDay || !window?.lastDay) return Boolean(iso);
  if (!iso) return false;
  const day = String(iso).slice(0, 10);
  return day >= window.firstDay && day <= window.lastDay;
}

function durationHours(pull) {
  const start = Date.parse(pull.created_at);
  const end = Date.parse(pull.merged_at);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return (end - start) / MS_PER_HOUR;
}

function roundHours(value) {
  if (value === null || value === undefined) return null;
  const factor = 10 ** HOUR_DECIMALS;
  return Math.round(value * factor) / factor;
}

function linksMergedPull(row, pulls) {
  if (row?.source !== MONITOR_SOURCE || row?.kind !== MONITOR_KIND) return false;
  const sha = shaOf(row);
  const numbers = pullNumbersOf(row);
  return pulls.some((pull) => shaMatches(pull, sha) || numbers.has(Number(pull.number)));
}

function shaOf(row) {
  const context = String(row?.payload?.context || "");
  const fromContext = context.match(SHA_IN_CONTEXT);
  if (fromContext) return fromContext[1].toLowerCase();
  const actual = String(row?.payload?.actual || "");
  const fromActual = actual.match(/^([0-9a-f]{7,40})\b/i);
  return fromActual ? fromActual[1].toLowerCase() : "";
}

function pullNumbersOf(row) {
  const numbers = new Set();
  for (const ref of row?.refs || []) {
    const hit = String(ref).match(PULL_IN_REF);
    if (hit) numbers.add(Number(hit[1]));
  }
  return numbers;
}

function shaMatches(pull, sha) {
  if (!sha) return false;
  const merge = String(pull.merge_commit_sha || "").toLowerCase();
  if (!merge) return false;
  return merge === sha || merge.startsWith(sha) || sha.startsWith(merge);
}

function unavailable(reason) {
  return { leadTimeHours: null, postMergeDefects: null, reason: String(reason || "api unreachable") };
}

const MS_PER_HOUR = 3_600_000;
const HOUR_DECIMALS = 2;
const P90 = 90;
const MONITOR_SOURCE = "monitor";
const MONITOR_KIND = "bug";
const SHA_IN_CONTEXT = /(?:^|\b)sha=([0-9a-f]{7,40})\b/i;
const PULL_IN_REF = /\/pull\/(\d+)\b/i;
