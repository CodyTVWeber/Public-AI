import { runBash } from "./run-bash.mjs";

export function stagingDeploy(root, config, execute) {
  const report = runReport(root, config);
  if (!report.ok) return report;
  if (!execute) return { ok: true, plan: true, deploy: "plan" };
  if (!config.staging.deploy_command) return { ok: false, reason: "staging deploy_command missing" };
  const ran = runBash(root, config.staging.deploy_command);
  if (ran.status !== 0) return { ok: false, reason: "previous staging deployment stays", deploy: "fail" };
  return { ok: true, plan: false, deploy: "pass" };
}

function runReport(root, config) {
  const hook = config.pre_deploy_report;
  if (!hook.command) return { ok: true };
  const ran = runBash(root, hook.command);
  if (ran.status === 0) return { ok: true };
  if (hook.required) return { ok: false, reason: "required report failed" };
  return { ok: true };
}
