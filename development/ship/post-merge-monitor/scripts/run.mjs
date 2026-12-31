#!/usr/bin/env node
import { appendFileSync, writeFileSync } from "node:fs";
import { MONITOR_REVERT_LABEL, loadConfig } from "./config.mjs";
import { stageSummaryMarkdown } from "./report.mjs";
import { commentOnMergedPr, openMonitorRevertPr } from "./githubActions.mjs";
import { createRevertPrWithGh } from "./openRevert.mjs";
import { runDeployStage, runHealthStage, runSmokeStage } from "./stages.mjs";

export async function runPostMergeMonitor(env, deps = {}) {
  const sha = resolveSha(env);
  const started = deps.now?.() ?? Date.now();
  const config = loadConfig(env);
  const stages = [];
  const outcome = await executeStages({ env, deps, sha, started, stages, config });
  writeSummary({ env, summary: stageSummaryMarkdown(stages), deps });
  const revert = await maybeOpenRevert({ env, deps, sha, ok: outcome.ok, stages, config });
  await maybeComment({ env, deps, sha, ok: outcome.ok, stages, revert, config });
  return {
    ok: outcome.ok,
    sha,
    stages,
    deploy: outcome.deploy,
    revert,
    reason: firstFailureReason(stages) || "all stages passed",
    label: MONITOR_REVERT_LABEL,
  };
}

async function executeStages({ env, deps, sha, started, stages, config }) {
  const ctx = { env, deps, sha, started, stages, config, deploy: null };
  const deploy = await runDeployStage(ctx);
  ctx.deploy = deploy.value;
  const smokeOk = deploy.ok ? await runSmokeStage(ctx) : false;
  const healthOk = deploy.ok && smokeOk ? await runHealthStage(ctx) : false;
  return { ok: Boolean(deploy.ok && smokeOk && healthOk), deploy: deploy.value };
}

async function maybeOpenRevert({ env, deps, sha, ok, stages, config }) {
  if (ok || !env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) return { opened: false };
  return openMonitorRevertPr({
    monitorFailed: true,
    sha,
    reason: firstFailureReason(stages),
    alreadyOpen: env.REVERT_ALREADY_OPEN === "true",
    config,
    createRevertPr: deps.createRevertPr || defaultCreateRevertPr(env),
  });
}

async function maybeComment({ env, deps, sha, ok, stages, revert, config }) {
  if (!env.GITHUB_TOKEN || !env.GITHUB_REPOSITORY) return;
  await commentOnMergedPr({
    repo: env.GITHUB_REPOSITORY,
    sha,
    token: env.GITHUB_TOKEN,
    fetch: deps.fetch || globalThis.fetch,
    ok,
    stages,
    revertUrl: revert.url,
    pingLogin: config.pingLogin,
  });
}

function firstFailureReason(stages) {
  return stages.find((stage) => !stage.ok)?.detail || "";
}

function resolveSha(env) {
  const sha = env.MONITOR_SHA || env.GITHUB_SHA;
  if (!sha) throw new Error("MONITOR_SHA or GITHUB_SHA is required");
  return String(sha);
}

function writeSummary({ env, summary, deps }) {
  const path = env.GITHUB_STEP_SUMMARY;
  if (!path) return;
  const write = deps.writeSummary || appendFileSync;
  write(path, `${summary}\n`);
}

function defaultCreateRevertPr(env) {
  if (env.MONITOR_REVERT_DRY_RUN === "true") return writeRevertRequest(env);
  return async (payload) =>
    createRevertPrWithGh({
      ...payload,
      repo: env.GITHUB_REPOSITORY,
      base: env.DEFAULT_BRANCH || "main",
    });
}

function writeRevertRequest(env) {
  return async (payload) => {
    const outPath = env.REVERT_REQUEST_PATH || "/tmp/post-merge-monitor-revert.json";
    writeFileSync(outPath, JSON.stringify(payload, null, 2));
    return { url: "", number: 0, deferred: true, path: outPath };
  };
}

const invokedDirectly = process.argv[1]?.endsWith("run.mjs");
if (invokedDirectly) {
  runPostMergeMonitor(process.env)
    .then((result) => {
      console.log(JSON.stringify(result, null, 2));
      process.exit(result.ok ? 0 : 1);
    })
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
