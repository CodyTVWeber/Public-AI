import { join } from 'node:path';
import { askAdapter } from './factory_adapters.mjs';
import { bindAdapter } from './factory_resolve.mjs';
import { reserve, capsFor } from './factory_caps.mjs';
import { isKilled } from './factory_config.mjs';
import { writeJson } from './factory_files.mjs';
import { appendEvent, writeLedger } from './factory_ledger.mjs';
import { renderPrompt } from './factory_prompt.mjs';
import { relatedRows } from './factory_related.mjs';
import { chicagoDay } from './factory_schedule.mjs';

export function spawnFor(job) {
  const { scope, verdict } = job;
  const { run } = scope;
  const row = verdict === ONCE ? afterDeploy(job.row) : job.row;
  const slot = reserveSlot(scope, row);
  if (!slot.ok) return hold(job, slot.reason);
  if (run.settings.mode !== 'live') {
    run.caps = slot.caps;
    return hold(job, undefined);
  }
  if (isKilled(run.settings)) return hold(job, 'killed');
  const started = askSpawn(scope, row);
  if (!started?.agent_id) return hold(job, started === undefined ? 'no-spawn-adapter' : 'spawn-failed');
  run.caps = slot.caps;
  writeLaunch({ scope, verdict, old: job.row, row, started });
  return {};
}

function reserveSlot(scope, row) {
  const { run, repo, overrides } = scope;
  return reserve({ caps: run.caps, repo: repo.id, row, day: chicagoDay(run.now), limits: capsFor(overrides) });
}

function hold({ scope, row, verdict }, reason) {
  const extra = { verdict, held: reason };
  appendEvent(scope.ledger, { row, event: 'skip', at: scope.run.now, extra });
  return { held: reason };
}

function afterDeploy(row) {
  const { agent_id: agent, branch, pr, deployed_at: deployed, prior } = row;
  const earlier = [...(prior || []), { agent_id: agent, branch, pr, deployed_at: deployed }];
  const cleared = { agent_id: null, branch: null, pr: null, pr_at: null, merged_at: null, deployed_at: null };
  return { ...row, ...cleared, prior: earlier };
}

function askSpawn(scope, row) {
  const { overrides, repo } = scope;
  const bound = bindAdapter(overrides.adapters?.spawn, repo);
  if (!bound) return undefined;
  const { fingerprint, attempts, branch, pr } = row;
  const payload = { repo: repo.id, fingerprint, attempt: attempts + 1, branch, pr, prompt: promptFor(scope, row) };
  return askAdapter({ name: 'spawn', command: bound.command, repo: bound.repo, payload });
}

function promptFor(scope, row) {
  const { ledger, stackPaths, repo, lastRun } = scope;
  const related = relatedRows({ ledger, fingerprint: row.fingerprint, stackPaths });
  return renderPrompt({ repoId: repo.id, row, related, since: newestSeen(related) || lastRun });
}

function newestSeen(related) {
  const stamps = related.map((other) => other.last_seen_at || other.last_seen);
  return stamps.filter(Boolean).sort().at(-1);
}

function writeLaunch(job) {
  const { scope, verdict, old } = job;
  const { run, ledger } = scope;
  if (verdict === 'relaunch-stale') appendStatus(scope, { ...old, status: 'stalled' });
  if (old.agent_id) appendStatus(scope, { ...old, status: 'superseded', superseded_at: run.now });
  const event = verdict === 'launch' ? 'launch' : 'relaunch';
  appendEvent(ledger, { row: launchedRow(job), event, at: run.now, extra: { verdict } });
  writeLedger(ledger);
  writeJson(join(run.settings.stateDir, 'caps.json'), run.caps);
}

function launchedRow({ scope, verdict, row, started }) {
  const { now } = scope.run;
  return {
    ...row,
    status: 'in-flight',
    agent_id: started.agent_id,
    branch: started.branch || row.branch,
    attempts: row.attempts + 1,
    launched_at: now,
    recurred_at: verdict === ONCE ? now : row.recurred_at,
  };
}

function appendStatus(scope, row) {
  appendEvent(scope.ledger, { row, event: 'status', at: scope.run.now });
}

const ONCE = 'relaunch-once';
