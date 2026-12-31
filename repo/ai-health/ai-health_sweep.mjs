import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { EXIT_OK } from "./ai-health_const.mjs";
import { loadSweepChecks } from "./ai-health_sweep_load.mjs";
import { summarizeOutput } from "./ai-health_sweep_parse.mjs";
import { sprawlReport } from "./ai-health_sweep_sprawl.mjs";
import { sizeReport } from "./ai-health_sweep_size.mjs";
import { DEFAULT_DEPTH } from "./ai-health_sweep_folders.mjs";
import { issuesReport, slimIssues } from "./ai-health_issues.mjs";
import {
  decideIssueAction,
  parsePrior,
  renderIssueBody,
  summaryTable,
} from "./ai-health_sweep_issue.mjs";
import { applyIssueAction, findOpenSweepIssue } from "./ai-health_sweep_post.mjs";

export const REPORT_FILE = "repo-health.json";
const OUTPUT_MAX_BYTES = 32 * 1024 * 1024;

export async function runSweep(args) {
  const checks = runAllChecks(loadSweepChecks(args.root), args.root);
  const report = await buildReport(args, checks);
  writeReport(args.root, report);
  const prior = parsePrior(report.priorBody || "");
  const body = renderIssueBody(report, prior);
  const decision = decideIssueAction({
    checks, size: report.size, openIssue: report.openIssue, priorBody: report.priorBody || "",
  });
  const posted = applyIssueAction({
    root: args.root, dryRun: args.dryRun, decision, body, openIssue: report.openIssue,
  });
  return packResult({ report, body, decision, posted });
}

async function buildReport(args, checks) {
  const openIssue = args.dryRun ? null : findOpenSweepIssue({ root: args.root });
  const depth = Number(args.depth || DEFAULT_DEPTH);
  return {
    mode: "sweep",
    dryRun: Boolean(args.dryRun),
    checks,
    sprawl: sprawlReport(args.root),
    size: sizeReport(args.root, { depth }),
    issues: await issuesForSweep(args),
    openIssue,
    priorBody: openIssue?.body || "",
  };
}

function issuesForSweep(args) {
  return issuesReport({
    root: args.root,
    fetchIssues: args.fetchIssues,
    issues: args.issues,
    hotspotFolders: args.hotspotFolders,
    now: args.now,
  });
}

function packResult(job) {
  return {
    report: {
      ...job.report,
      body: job.body,
      decision: job.decision,
      posted: job.posted,
      summary: summaryTable(job.report.checks),
    },
    code: EXIT_OK,
  };
}

function runAllChecks(specs, root) {
  return specs.map((spec) => runOneCheck(spec, root));
}

function runOneCheck(spec, root) {
  const started = Date.now();
  const ran = spawnSync("bash", ["-lc", spec.run], {
    cwd: join(root, spec.cwd || "."),
    encoding: "utf8",
    maxBuffer: OUTPUT_MAX_BYTES,
  });
  const summary = summarizeOutput(`${ran.stdout || ""}${ran.stderr || ""}`);
  return {
    name: spec.name,
    exit: ran.status == null ? 1 : ran.status,
    fail_count: summary.fail_count,
    warn_count: summary.warn_count,
    top_offenders: summary.top_offenders,
    duration: Date.now() - started,
  };
}

function writeReport(root, report) {
  const path = join(root, REPORT_FILE);
  const payload = {
    checks: report.checks,
    sprawl: report.sprawl,
    size: report.size,
    issues: slimIssues(report.issues),
  };
  writeFileSync(path, `${JSON.stringify(payload, null, 2)}\n`);
}
