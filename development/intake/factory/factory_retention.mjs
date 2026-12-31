import { readLines, writeText } from './factory_files.mjs';

export function mergeAndPrune(ledger, job) {
  const cutoff = Date.parse(job.now) - (job.retainDays ?? RETAIN_DAYS) * MS_PER_DAY;
  for (const row of Object.values(ledger.index)) ledger.summary[row.fingerprint] = summarize(row, ledger.summary);
  ledger.summary = capSummary(ledger.summary);
  const pruned = Object.values(ledger.index).filter((row) => isExpired(row, cutoff));
  for (const row of pruned) delete ledger.index[row.fingerprint];
  if (pruned.length) writePrunedLog(ledger, { pruned, cutoff, now: job.now });
}

export function capSummary(summary) {
  const newest = Object.values(summary).sort((left, right) => String(right.last_seen).localeCompare(String(left.last_seen)));
  const kept = [];
  let bytes = WRAPPER_BYTES;
  for (const row of newest.slice(0, SUMMARY_MAX_ROWS)) {
    bytes += Buffer.byteLength(`${JSON.stringify(row.fingerprint)}:${JSON.stringify(row)},`);
    if (bytes > SUMMARY_MAX_BYTES) break;
    kept.push([row.fingerprint, row]);
  }
  return Object.fromEntries(kept);
}

function summarize(row, summary) {
  const past = summary[row.fingerprint];
  return {
    fingerprint: row.fingerprint,
    first_seen: past?.first_seen || row.queued_at,
    last_seen: row.last_seen_at,
    attempts: row.attempts,
    prs: [...new Set([...(past?.prs || []), row.pr].filter(Boolean))],
    outcome: row.status,
    related: row.related || [],
  };
}

function isExpired(row, cutoff) {
  const resolvedAt = resolvedStamp(row);
  return Boolean(resolvedAt) && Date.parse(resolvedAt) < cutoff;
}

function resolvedStamp(row) {
  if (row.status === 'superseded') return row.superseded_at;
  if (row.status !== 'deployed') return '';
  return Date.parse(row.last_seen_at) > Date.parse(row.deployed_at) ? '' : row.deployed_at;
}

function writePrunedLog(ledger, job) {
  const names = new Set(job.pruned.map((row) => row.fingerprint));
  const all = [...readLines(ledger.paths.log), ...ledger.pending];
  const kept = all.filter((line) => !names.has(line.fingerprint) || Date.parse(line.at) >= job.cutoff);
  const notes = [...names].map((fingerprint) => ({ fingerprint, at: job.now, event: 'prune' }));
  writeText(ledger.paths.log, [...kept, ...notes].map((line) => `${JSON.stringify(line)}\n`).join(''));
  ledger.pending = [];
}

const RETAIN_DAYS = 30;
const SUMMARY_MAX_ROWS = 4096;
const SUMMARY_MAX_BYTES = 512 * 1024;
const WRAPPER_BYTES = 16;
const MS_PER_DAY = 86400000;
