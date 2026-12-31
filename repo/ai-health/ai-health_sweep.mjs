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
import {
  complexityFromRaw,
  complexityReport,
  hotspotFilePaths,
  slimComplexityPayload,
} from "./ai-health_sweep_complexity.mjs";

export const REPORT_FILE = "repo-health.json";
export const COMPLEXITY_CHECK = "complexity";
const OUTPUT_MAX_BYTES = 32 * 1024 * 1024;

export async function runSweep(args) {
  const ran = runAllChecks(loadSweepChecks(args.root), args.root);
  const report = await buildReport({ args, checks: ran.checks, complexityRaw: ran.complexityRaw });
  writeReport(args.root, report);
  const prior = parsePrior(report.priorBody || "");
  const body = renderIssueBody(report, prior);
  const decision = decideIssueAction({
    checks: report.checks,
    size: report.size,
    complexity: report.complexity,
    openIssue: report.openIssue,
    priorBody: report.priorBody || "",
  });
  const posted = applyIssueAction({
    root: args.root, dryRun: args.dryRun, decision, body, openIssue: report.openIssue,
  });
  return packResult({ report, body, decision, posted });
}

async function buildReport(job) {
  const { args, checks, complexityRaw } = job;
  const openIssue = args.dryRun ? null : findOpenSweepIssue({ root: args.root });
  const depth = Number(args.depth || DEFAULT_DEPTH);
  const complexity = args.complexity
    || complexityFromRaw(complexityRaw, args.root)
    || await complexityReport(args.root);
  return {
    mode: "sweep",
    dryRun: Boolean(args.dryRun),
    checks,
    sprawl: sprawlReport(args.root),
    size: sizeReport(args.root, { depth }),
    complexity,
    issues: await issuesForSweep(args, complexity),
    openIssue,
    priorBody: openIssue?.body || "",
  };
}

function issuesForSweep(args, complexity) {
  return issuesReport({
    root: args.root,
    fetchIssues: args.fetchIssues,
    issues: args.issues,
    hotspotFolders: args.hotspotFolders || complexity?.folder_paths,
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
  let complexityRaw = "";
  const checks = specs.map((spec) => {
    const ran = runOneCheck(spec, root);
    if (spec.name === COMPLEXITY_CHECK) complexityRaw = ran.stdout || "";
    return slimCheckRow(ran);
  });
  return { checks, complexityRaw };
}

function runOneCheck(spec, root) {
  const started = Date.now();
  const ran = spawnSync("bash", ["-lc", spec.run], {
    cwd: join(root, spec.cwd || "."),
    encoding: "utf8",
    maxBuffer: OUTPUT_MAX_BYTES,
  });
  const stdout = ran.stdout || "";
  const summary = summarizeOutput(`${stdout}${ran.stderr || ""}`);
  return {
    name: spec.name,
    exit: ran.status == null ? 1 : ran.status,
    fail_count: summary.fail_count,
    warn_count: summary.warn_count,
    top_offenders: offendersFor({ name: spec.name, summary, stdout }),
    duration: Date.now() - started,
    stdout,
  };
}

function slimCheckRow(row) {
  return {
    name: row.name,
    exit: row.exit,
    fail_count: row.fail_count,
    warn_count: row.warn_count,
    top_offenders: row.top_offenders,
    duration: row.duration,
  };
}

function offendersFor(job) {
  if (job.name !== COMPLEXITY_CHECK) return job.summary.top_offenders;
  const fromJson = hotspotFilePaths(job.stdout);
  return fromJson.length ? fromJson : job.summary.top_offenders;
}

function writeReport(root, report) {
  const path = join(root, REPORT_FILE);
  const payload = {
    checks: report.checks,
    sprawl: report.sprawl,
    size: report.size,
    complexity: slimComplexityPayload(report.complexity),
    issues: slimIssues(report.issues),
  };
  writeFileSync(path, `${JSON.stringify(payload, null, 2)}\n`);
}
