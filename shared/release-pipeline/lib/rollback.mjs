import { runBash } from "./run-bash.mjs";
import { readOnlyVerify } from "./migrate.mjs";

export function rollback(job) {
  if (!job.execute) return { ok: true, plan: true, reason: "plan-only rollback" };
  const restored = restoreScratch(job);
  if (!restored.ok) return restored;
  const verified = readOnlyVerify(job.root);
  if (!verified.ok) return verified;
  if (!job.swap) return { ok: true, plan: false, swapped: false };
  return swapIn(job);
}

function restoreScratch(job) {
  const command = job.env.RELEASE_RESTORE_COMMAND || "";
  if (!command) return { ok: false, reason: "restore command missing" };
  const ran = runBash(job.root, command);
  if (ran.status !== 0) return { ok: false, reason: "scratch restore failed" };
  return { ok: true };
}

function swapIn(job) {
  const command = job.env.RELEASE_SWAP_COMMAND || "";
  if (!command) return { ok: false, reason: "swap command missing" };
  const ran = runBash(job.root, command);
  if (ran.status !== 0) return { ok: false, reason: "swap failed" };
  return { ok: true, swapped: true, kept: "failed database renamed and kept" };
}

export function appRollback(job) {
  if (!job.execute) return { ok: true, plan: true };
  const previous = job.config.production.deploy_command;
  if (!previous) return { ok: false, reason: "deploy command missing" };
  const ran = runBash(job.root, previous);
  if (ran.status !== 0) return { ok: false, reason: "application rollback failed" };
  return { ok: true };
}
