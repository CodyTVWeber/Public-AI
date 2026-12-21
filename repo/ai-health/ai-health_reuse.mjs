import { packScript, runBash } from "./ai-health_spawn.mjs";
import { exists, joinPath } from "./ai-health_fs.mjs";

export function reuseChecks(job) {
  return {
    catalog: runCatalog(job.root),
    links: runLinks(job.root),
    slash: runSlash(job.root),
    verify: runVerify(job),
  };
}

export function reuseHardFails(reuse) {
  const fails = [];
  if (reuse.catalog.status !== 0) fails.push("check-skill-catalog");
  if (reuse.links.status !== 0) fails.push("check-links");
  if (reuse.slash.status !== 0 && reuse.slash.status !== 2) fails.push("check-slash-only");
  return fails;
}

export function learnAdapterModule(root) {
  return packScript(root, "repo/learn/scripts/adapters/load.mjs");
}

function runCatalog(root) {
  return runNamed(root, ["shared/check-skill-catalog.sh", ".public-ai/shared/check-skill-catalog.sh"]);
}

function runLinks(root) {
  return runNamed(root, ["shared/check-links.sh", ".public-ai/shared/check-links.sh"]);
}

function runSlash(root) {
  return runNamed(root, ["shared/check-slash-only.sh", ".public-ai/shared/check-slash-only.sh"]);
}

function runNamed(root, rels) {
  const script = rels.map((rel) => packScript(root, rel)).find(Boolean);
  if (!script) return missing(rels[0]);
  return runBash({ script, args: [ROOT_FLAG, root], cwd: root });
}

function runVerify(job) {
  const script = packScript(job.root, "repo/setup-repo/scripts/verify-repo.sh")
    || packScript(job.root, ".public-ai/repo/setup-repo/scripts/verify-repo.sh");
  if (!script) return { skipped: true, status: 0, stdout: "", stderr: "verify-repo absent" };
  if (!looksInstalled(job.root)) return { skipped: true, status: 0, stdout: "", stderr: "not a consumer install" };
  return runBash({ script, args: [job.root], cwd: job.root });
}

function looksInstalled(root) {
  return exists(joinPath(root, ".ai", "guardrails.json"))
    || exists(joinPath(root, ".public-ai", ".wired"));
}

function missing(name) {
  return { skipped: true, status: 0, stdout: "", stderr: `${name} absent` };
}

const ROOT_FLAG = "--root";
