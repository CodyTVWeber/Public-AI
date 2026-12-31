export function guardExecute(job) {
  const names = job.config.execute;
  if (!job.env[names.operator_var]) return refuse("operator missing");
  if (!job.env[names.controlled_host_var]) return refuse("controlled-host flag missing");
  if (inCi(job.env) && !job.productionRunner) return refuse("CI context");
  if (!job.env[names.target_var]) return refuse("target missing");
  if (!job.env[names.backup_var]) return refuse("backup location missing");
  if (pathOverride(job.env)) return refuse("production path overrides");
  if (job.outsideWindow) return refuse("outside window");
  return { ok: true };
}

function refuse(reason) {
  return { ok: false, reason };
}

function inCi(env) {
  return env.CI === "true" || env.GITHUB_ACTIONS === "true" || env.FORGEJO_ACTIONS === "true";
}

function pathOverride(env) {
  return Boolean(env.RELEASE_CONFIG || env.RELEASE_APPROVALS_DIR || env.RELEASE_FLAG_FILE);
}
