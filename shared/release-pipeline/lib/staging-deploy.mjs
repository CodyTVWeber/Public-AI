import { runBash } from "./run-bash.mjs";
import { runReport } from "./pre-deploy-report.mjs";
import { gitOut } from "./git-run.mjs";

export function stagingDeploy(root, config, execute) {
  const commit = gitOut(root, ["rev-parse", "HEAD"]) || "unknown";
  const now = new Date().toISOString().replace(/\.\d+Z$/, "Z");
  const report = runReport({ root, config, commit, now });
  if (!report.ok) return report;
  if (!execute) return { ok: true, plan: true, deploy: "plan" };
  if (!config.staging.deploy_command) return { ok: false, reason: "staging deploy_command missing" };
  const ran = runBash(root, config.staging.deploy_command);
  if (ran.status !== 0) return { ok: false, reason: "previous staging deployment stays", deploy: "fail" };
  return { ok: true, plan: false, deploy: "pass" };
}
