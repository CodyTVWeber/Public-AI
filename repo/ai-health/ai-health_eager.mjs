import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { packScript, runBash } from "./ai-health_spawn.mjs";
import { absOf, exists, readText } from "./ai-health_fs.mjs";
import { sizeOrNull } from "../../shared/measure-eager-context_roots.mjs";

export function eagerReport(job) {
  const script = packScript(job.root, "shared/measure-eager-context.sh");
  const budgetPath = absOf(job.root, BUDGET_REL);
  if (!script || !exists(budgetPath)) {
    return { advisory: true, skipped: true, detail: "measure-eager-context or budget absent" };
  }
  return measure(job, script, budgetPath);
}

function measure(job, script, budgetPath) {
  const home = job.home || mkdtempSync(join(tmpdir(), "ai-health-home-"));
  const ran = runBash({
    script,
    args: ["--home", home, "--scenario", "checkout", "--root", job.root, "--budget", budgetPath],
    cwd: job.root,
  });
  return packResult({ ran, budgetPath, root: job.root });
}

function packResult(job) {
  const report = parseJson(job.ran.stdout);
  return {
    advisory: true,
    skipped: false,
    over: job.ran.status !== 0,
    numbers: report,
    budget: parseJson(readText(job.budgetPath) || "{}"),
    agentsMd: sizeOrNull(absOf(job.root, "AGENTS.md")),
    stderr: job.ran.stderr.trim(),
  };
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

const BUDGET_REL = "shared/eager-budget.json";
