import { spawnSync } from 'node:child_process';

export function askAdapter(job) {
  const got = runAdapter({ ...job, input: JSON.stringify(job.payload) });
  if (!got.ok) return null;
  try {
    return JSON.parse(got.stdout || '{}');
  } catch {
    return null;
  }
}

export function runAdapter(job) {
  const [bin, ...args] = job.command;
  const got = spawnSync(bin, args, {
    cwd: job.repo.root,
    env: adapterVars(job.name, job.repo.vars),
    input: job.input || '',
    encoding: 'utf8',
    timeout: ADAPTER_TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
  });
  return { ok: got.status === 0, stdout: got.stdout || '' };
}

export function adapterVars(name, vars) {
  const allowed = TOKENS_BY_ADAPTER[name] || [];
  const scoped = Object.entries(vars).filter(([key]) => !key.endsWith('_TOKEN') || allowed.includes(key));
  const host = HOST_KEYS.filter((key) => process.env[key]).map((key) => [key, process.env[key]]);
  return Object.fromEntries([...host, ...scoped]);
}

const FORGE = 'FORGE_TOKEN';
const TRACKER = 'TRACKER_TOKEN';
const AGENT = 'AGENT_TOKEN';
const TOKENS_BY_ADAPTER = {
  sync: [FORGE],
  tracker: [TRACKER],
  vuln: [FORGE],
  logs: ['LOG_TOKEN', 'HEALTH_TOKEN'],
  feeds: [FORGE],
  status: [FORGE, AGENT],
  spawn: [AGENT],
  followup: [AGENT],
  escalate: [TRACKER],
};
const HOST_KEYS = ['PATH', 'HOME', 'TMPDIR'];
const ADAPTER_TIMEOUT_MS = 300000;
const MAX_OUTPUT_BYTES = 16 * 1024 * 1024;
