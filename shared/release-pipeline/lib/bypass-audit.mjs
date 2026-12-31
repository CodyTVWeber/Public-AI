import { bypassState, readBypass } from "./bypass-flag.mjs";

export function auditBypass(job) {
  const name = job.config.gate.flag_key;
  const present = variablePresent(job, name);
  const committed = readBypass(job.root, job.config);
  const state = bypassState(job.root, job.config);
  if (present) {
    return { ok: false, reason: `variable ${name} exists`, committed: committed.value, state };
  }
  return { ok: true, committed: committed.value, state };
}

function variablePresent(job, name) {
  if (job.env[name]) return true;
  if (job.repoVars && job.repoVars[name]) return true;
  return false;
}
