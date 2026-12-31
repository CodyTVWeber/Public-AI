import { loadConfig } from "./config.mjs";
import { runDeployCheck } from "./deployCheck.mjs";
import { runHealthCompareStage } from "./healthSample.mjs";
import { runSmokeChecks } from "./smoke.mjs";

export async function runDeployStage(ctx) {
  const cfg = ctx.config || loadConfig(ctx.env);
  if (cfg.skipDeploy || !cfg.deployCheckCommand) {
    return skippedStage(ctx.stages, "deploy", "deploy skipped (no DEPLOY_CHECK_COMMAND or SKIP_DEPLOY)");
  }
  return captureStage({
    stages: ctx.stages,
    name: "deploy",
    run: () =>
      runDeployCheck({
        command: cfg.deployCheckCommand,
        cwd: ctx.deps.cwd,
        env: { ...ctx.env, MONITOR_SHA: ctx.sha },
        runCommand: ctx.deps.runCommand,
        spawnImpl: ctx.deps.spawnImpl,
      }),
  });
}

export async function runSmokeStage(ctx) {
  const cfg = ctx.config || loadConfig(ctx.env);
  if (cfg.skipSmoke) {
    skippedStage(ctx.stages, "smoke", "smoke skipped (SKIP_SMOKE)");
    return true;
  }
  const baseUrl = ctx.deploy?.url || cfg.productionAppUrl;
  if (!baseUrl || !cfg.smokeRoutes.length) {
    skippedStage(ctx.stages, "smoke", "smoke skipped (no URL or routes)");
    return true;
  }
  const result = await captureStage({
    stages: ctx.stages,
    name: "smoke",
    run: () =>
      runSmokeChecks({
        baseUrl,
        config: cfg,
        fetch: ctx.deps.fetch,
      }),
  });
  return result.ok;
}

export async function runHealthStage(ctx) {
  const cfg = ctx.config || loadConfig(ctx.env);
  if (cfg.skipHealth || !cfg.healthSampleCommand) {
    skippedStage(ctx.stages, "prod-health", "prod-health skipped (no HEALTH_SAMPLE_COMMAND or SKIP_HEALTH)");
    return true;
  }
  const result = await captureStage({
    stages: ctx.stages,
    name: "prod-health",
    run: () =>
      runHealthCompareStage({
        command: cfg.healthSampleCommand,
        config: cfg,
        sha: ctx.sha,
        env: ctx.env,
        cwd: ctx.deps.cwd,
        mergeAtMs: Number(ctx.env.MERGE_AT_MS || ctx.started),
        deployedAtMs: ctx.deps.now?.() ?? Date.now(),
        sampleDelayMs: cfg.healthSampleDelayMs,
        nowMs: ctx.deps.now?.(),
        sleep: ctx.deps.sleep,
        runCommand: ctx.deps.runCommand,
        spawnImpl: ctx.deps.spawnImpl,
      }),
  });
  return result.ok;
}

function skippedStage(stages, name, detail) {
  stages.push({ name, ok: true, durationMs: 0, detail, skipped: true });
  return { ok: true, value: { ok: true, skipped: true, reason: detail } };
}

async function captureStage({ stages, name, run }) {
  const started = Date.now();
  const outcome = await attemptStage(run);
  stages.push({
    name,
    ok: outcome.ok,
    durationMs: Date.now() - started,
    detail: outcome.detail,
  });
  return { ok: outcome.ok, value: outcome.value };
}

async function attemptStage(run) {
  try {
    return stageSuccess(await run());
  } catch (error) {
    return { ok: false, value: null, detail: errorMessage(error) };
  }
}

function stageSuccess(value) {
  return {
    ok: value.ok !== false,
    value,
    detail: value.detail || value.reason || value.url || "",
  };
}

function errorMessage(error) {
  return error instanceof Error ? error.message : String(error);
}
