import { assess } from './factory_liveness.mjs';

export function gate(job) {
  const { status, agent_id: agent } = job.row;
  if (status === 'escalated') return ESCALATE;
  if (status === 'merged') return 'wait-deploy';
  if (status === 'deployed') return afterDeploy(job.row);
  if (status === 'queued' || !agent) return 'launch';
  return forLiveAgent(job);
}

function afterDeploy(row) {
  if (!isAfter(row.last_seen_at, row.deployed_at)) return SKIP;
  return row.recurred_at ? ESCALATE : 'relaunch-once';
}

function forLiveAgent(job) {
  const state = assess(job);
  if (state === 'dead') return 'relaunch-dead';
  if (state === 'rejected') return ESCALATE;
  if (state === 'stale-running') return STALE;
  if (state === 'stale-pr' && isAfter(job.row.last_seen_at, job.row.launched_at)) return STALE;
  return SKIP;
}

function isAfter(stamp, mark) {
  return Date.parse(stamp) > Date.parse(mark);
}

const ESCALATE = 'escalate';
const SKIP = 'skip-active';
const STALE = 'relaunch-stale';
