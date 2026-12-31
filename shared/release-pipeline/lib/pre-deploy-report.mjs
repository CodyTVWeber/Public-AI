import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { runBash } from "./run-bash.mjs";
import { parseKv } from "./kv-record.mjs";

export function runReport(job) {
  const hook = job.config.pre_deploy_report;
  if (!hook.command) {
    if (hook.required) return { ok: false, reason: "report command missing" };
    return { ok: true, report: {}, path: "" };
  }
  const ran = runBash(job.root, hook.command);
  if (ran.status !== 0) return failReport(hook, ran);
  const report = parseKv(ran.stdout || "");
  const path = saveReport(job, report);
  return { ok: true, report, path, stdout: ran.stdout || "" };
}

export function idleDecision(job) {
  if (job.config.production.auto_deploy !== "when_idle") {
    return { auto: false, reason: "auto_deploy off" };
  }
  if (job.gate.decision !== "deploy") return { auto: false, reason: "gate not deploy" };
  const count = job.report.active_sessions;
  if (count === undefined || count === "" || count === "unknown") {
    return { auto: false, reason: "unknown session count" };
  }
  if (count !== "0") return { auto: false, reason: "sessions active" };
  return { auto: true, reason: "idle" };
}

function failReport(hook, ran) {
  if (hook.required) return { ok: false, reason: "required report failed" };
  return { ok: true, report: {}, path: "", stdout: ran.stderr || "" };
}

function saveReport(job, report) {
  const dir = join(job.root, job.config.pre_deploy_report.reports_dir);
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `${job.commit}.report`);
  const body = [
    `commit=${job.commit}`,
    `time=${job.now}`,
    ...Object.entries(report).map(([key, value]) => `${key}=${value}`),
  ].join("\n");
  writeFileSync(path, `${body}\n`);
  return path;
}
