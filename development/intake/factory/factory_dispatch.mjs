import { join } from 'node:path';
import { askAdapter } from './factory_adapters.mjs';
import { bindAdapter } from './factory_resolve.mjs';
import { appendLines } from './factory_files.mjs';
import { gate } from './factory_gate.mjs';
import { appendEvent } from './factory_ledger.mjs';
import { applyReport } from './factory_liveness.mjs';
import { spawnFor } from './factory_spawn.mjs';

export function dispatchRows(scope) {
  const rows = Object.values(scope.ledger.index).filter((row) => isCandidate(row, scope.seen));
  rows.sort((left, right) => String(left.queued_at).localeCompare(String(right.queued_at)));
  for (const row of rows) dispatch(scope, row.fingerprint);
}

function isCandidate(row, seen) {
  if (seen.has(row.fingerprint) || OPEN_STATUSES.includes(row.status)) return true;
  return row.status === 'deployed' && Date.parse(row.last_seen_at) > Date.parse(row.deployed_at);
}

function dispatch(scope, fingerprint) {
  const { run, repo, ledger, staleHours } = scope;
  const known = ledger.index[fingerprint];
  const live = liveReport(scope, known);
  const row = applyReport({ row: known, live, now: run.now });
  if (row.status === known.status) ledger.index[fingerprint] = row;
  else appendEvent(ledger, { row, event: 'status', at: run.now });
  const verdict = gate({ row, live, now: run.now, staleHours });
  const outcome = act({ scope, row, verdict });
  run.emit({ repo: repo.id, fingerprint, title: row.title, verdict, ...outcome });
}

function liveReport(scope, row) {
  const { overrides, repo } = scope;
  const bound = bindAdapter(overrides.adapters?.status, repo);
  if (!bound || !row.agent_id || !WATCHED_STATUSES.includes(row.status)) return null;
  return askAdapter({ name: 'status', command: bound.command, repo: bound.repo, payload: row });
}

function act(job) {
  if (SPAWNING.includes(job.verdict)) return spawnFor(job);
  if (job.verdict === ESCALATE) return escalate(job);
  if (job.verdict === 'skip-active') return followUp(job);
  appendVerdict(job, 'skip');
  return {};
}

function followUp(job) {
  const { scope, row } = job;
  const { overrides, repo, seen } = scope;
  const bound = bindAdapter(overrides.adapters?.followup, repo);
  const wanted = bound && row.agent_id && seen.has(row.fingerprint) && isLiveMode(scope);
  const sent = wanted && askAdapter({ name: 'followup', command: bound.command, repo: bound.repo, payload: row });
  appendVerdict(job, sent ? 'follow-up' : 'skip');
  return {};
}

function escalate(job) {
  const { scope, row } = job;
  if (row.status === 'escalated' || !isLiveMode(scope)) {
    appendVerdict(job, 'skip');
    return {};
  }
  const { now } = scope.run;
  const next = { ...row, status: 'escalated', escalated_at: now };
  appendEvent(scope.ledger, { row: next, event: ESCALATE, at: now });
  reportToOwner(scope, next);
  return {};
}

function reportToOwner(scope, row) {
  const { run, repo, overrides } = scope;
  const { fingerprint, title, pr, branch, attempts } = row;
  const line = { at: run.now, repo: repo.id, fingerprint, title, pr, branch, attempts };
  appendLines(join(run.settings.stateDir, 'reports', 'escalations.jsonl'), [line]);
  const bound = bindAdapter(overrides.adapters?.escalate, repo);
  if (bound) askAdapter({ name: ESCALATE, command: bound.command, repo: bound.repo, payload: line });
}

function appendVerdict({ scope, row, verdict }, event) {
  appendEvent(scope.ledger, { row, event, at: scope.run.now, extra: { verdict } });
}

function isLiveMode(scope) {
  const { settings } = scope.run;
  return settings.mode === 'live';
}

const ESCALATE = 'escalate';
const SPAWNING = ['launch', 'relaunch-dead', 'relaunch-stale', 'relaunch-once'];
const OPEN_STATUSES = ['queued', 'in-flight', 'pr-open', 'stalled', 'merged'];
const WATCHED_STATUSES = ['in-flight', 'pr-open', 'stalled', 'merged'];
