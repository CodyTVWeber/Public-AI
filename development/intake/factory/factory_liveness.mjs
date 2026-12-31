export function assess(job) {
  const { run, pr } = job.live || {};
  if (!RUN_STATUSES.includes(run?.status)) return 'unknown';
  if (pr?.state === 'closed' && run.status !== RUNNING) return 'rejected';
  const open = pr?.state === 'open';
  const silent = Date.parse(job.now) - Date.parse(lastProgress(job.row, job.live));
  if (silent <= job.staleHours * MS_PER_HOUR && (run.status === RUNNING || open)) return 'handled';
  return staleState(run.status, open);
}

export function applyReport(job) {
  const { row, live } = job;
  if (!live) return row;
  const seen = { ...row, last_progress_at: lastProgress(row, live), branch: live.branch || row.branch };
  return { ...seen, ...pullRequestOf(job), ...stageOf(job) };
}

export function lastProgress(row, live) {
  const { run, pr, commit_at: committed, ci_at: checked } = live || {};
  return latest([run?.last_activity_at, pr?.updated_at, committed, checked, row.launched_at]);
}

export function latest(stamps) {
  const known = stamps.filter((stamp) => !Number.isNaN(Date.parse(stamp)));
  return known.sort((left, right) => Date.parse(left) - Date.parse(right)).at(-1) || EPOCH;
}

function staleState(status, open) {
  if (status === RUNNING) return open ? 'stale-pr' : 'stale-running';
  return status === 'finished' && open ? 'stale-pr' : 'dead';
}

function pullRequestOf({ row, live, now }) {
  const { number, url } = live.pr || {};
  return number || url ? { pr: number || url, pr_at: row.pr_at || now } : {};
}

function stageOf({ live, now }) {
  const state = live.pr?.state;
  if (live.deployed_at) return { status: 'deployed', deployed_at: live.deployed_at };
  if (state === 'merged') return { status: 'merged', merged_at: live.merged_at || now };
  return state === 'open' ? { status: 'pr-open' } : {};
}

const RUNNING = 'running';
const RUN_STATUSES = [RUNNING, 'finished', 'errored', 'missing'];
const MS_PER_HOUR = 3600000;
const EPOCH = '1970-01-01T00:00:00.000Z';
