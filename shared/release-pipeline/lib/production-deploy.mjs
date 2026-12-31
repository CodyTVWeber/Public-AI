import { decideGate } from "./gate.mjs";
import { idleDecision, runReport } from "./pre-deploy-report.mjs";
import { guardExecute } from "./exec-guard.mjs";
import { runBash } from "./run-bash.mjs";
import { runMonitor } from "./monitor.mjs";

export function productionDeploy(job) {
  const gate = decideGate(job);
  if (gate.decision !== "deploy") return { ok: true, gated: true, reason: gate.reason };
  const report = runReport(job);
  if (!report.ok) return report;
  if (!job.execute) return { ok: true, plan: true, gate };
  const permit = permitExecute(job, gate, report);
  if (!permit.ok) return permit;
  return runSteps(job);
}

function permitExecute(job, gate, report) {
  if (job.config.production.auto_deploy === "when_idle") {
    return idlePermit(job, gate, report);
  }
  return guardExecute({
    config: job.config,
    env: job.env,
    productionRunner: job.productionRunner,
    outsideWindow: false,
  });
}

function idlePermit(job, gate, report) {
  const idle = idleDecision({ config: job.config, gate, report: report.report });
  if (idle.auto) return { ok: true };
  return { ok: false, reason: idle.reason };
}

function runSteps(job) {
  const production = job.config.production;
  if (!production.backup_command) return { ok: false, reason: "backup command missing" };
  if (!production.deploy_command) return { ok: false, reason: "production deploy_command missing" };
  const backup = runBash(job.root, production.backup_command);
  if (backup.status !== 0) return { ok: false, reason: "backup failed" };
  const migrated = runOptional(job.root, production.migrate_command);
  if (!migrated.ok) return migrated;
  const deployed = runBash(job.root, production.deploy_command);
  if (deployed.status !== 0) return { ok: false, reason: "production deploy failed" };
  return monitorStep(job);
}

function runOptional(root, command) {
  if (!command) return { ok: true };
  const ran = runBash(root, command);
  if (ran.status !== 0) return { ok: false, reason: "migrate failed" };
  return { ok: true };
}

function monitorStep(job) {
  const monitored = runMonitor(job.root, job.config);
  if (!monitored.ok) return monitored;
  return { ok: true, plan: false };
}
