import {
  BASELINE_WINDOW_MS,
  HEALTH_SAMPLE_DELAY_MS,
  SAMPLE_WINDOW_MS,
  loadConfig,
} from "./config.mjs";
import { compareHealthWindows } from "./healthCompare.mjs";
import { runCommand } from "./runCommand.mjs";

export async function runHealthCompareStage(input) {
  const cfg = input.config || loadConfig(input.env || process.env);
  const command = String(input.command || cfg.healthSampleCommand || "").trim();
  if (!command) throw new Error("HEALTH_SAMPLE_COMMAND is required");
  const sleep = input.sleep || defaultSleep;
  await waitForSampleDelay(input, sleep, cfg);
  const windows = healthWindows(input, cfg);
  const baseline = await sampleWindow({ ...input, command, cfg, ...windows.baseline });
  const sample = await sampleWindow({ ...input, command, cfg, ...windows.sample });
  const compare = compareHealthWindows({
    baseline,
    sample,
    rules: { multiplier: cfg.errorRateMultiplier, minCount: cfg.minErrorCount },
  });
  return {
    ok: compare.ok,
    baseline,
    sample,
    compare,
    reason: compare.reason,
  };
}

export function parseHealthSampleOutput(stdout, windowMs) {
  const json = parseRequiredJson(stdout);
  const signatures = Array.isArray(json.signatures) ? json.signatures : [];
  const errorCount = Number(
    json.errorCount ?? signatures.reduce((sum, row) => sum + Number(row.count ?? 0), 0),
  );
  return {
    errorCount,
    windowMs: Math.max(1, Number(json.windowMs ?? windowMs ?? 1)),
    signatures,
    windowStart: json.windowStart,
    windowEnd: json.windowEnd,
  };
}

async function sampleWindow(input) {
  const env = {
    ...(input.env || process.env),
    WINDOW_START_MS: String(input.startMs),
    WINDOW_END_MS: String(input.endMs),
    WINDOW_START_ISO: new Date(input.startMs).toISOString(),
    WINDOW_END_ISO: new Date(input.endMs).toISOString(),
    MONITOR_SHA: String(input.sha || input.env?.MONITOR_SHA || ""),
  };
  const result = await (input.runCommand || runCommand)({
    command: input.command,
    cwd: input.cwd,
    env,
    spawnImpl: input.spawnImpl,
  });
  if (result.exitCode !== 0) {
    throw new Error(healthFailureDetail(result));
  }
  const parsed = parseHealthSampleOutput(result.stdout, input.endMs - input.startMs);
  return {
    ...parsed,
    windowStart: parsed.windowStart || new Date(input.startMs).toISOString(),
    windowEnd: parsed.windowEnd || new Date(input.endMs).toISOString(),
  };
}

async function waitForSampleDelay(input, sleep, cfg) {
  const nowMs = input.nowMs ?? Date.now();
  const deployedAtMs = Number(input.deployedAtMs ?? nowMs);
  const delayMs = Number(input.sampleDelayMs ?? cfg.healthSampleDelayMs ?? HEALTH_SAMPLE_DELAY_MS);
  const waitMs = Math.max(0, deployedAtMs + delayMs - nowMs);
  if (waitMs > 0) await sleep(waitMs);
}

function healthWindows(input, cfg) {
  const mergeAtMs = Number(input.mergeAtMs ?? input.nowMs ?? Date.now());
  const sampleEndMs = input.nowMs ?? Date.now();
  const baselineMs = cfg.baselineWindowMs || BASELINE_WINDOW_MS;
  const sampleMs = cfg.sampleWindowMs || SAMPLE_WINDOW_MS;
  return {
    baseline: { startMs: mergeAtMs - baselineMs, endMs: mergeAtMs },
    sample: { startMs: sampleEndMs - sampleMs, endMs: sampleEndMs },
  };
}

function parseRequiredJson(stdout) {
  const text = String(stdout || "").trim();
  const candidate = extractJsonObject(text);
  if (!candidate) throw new Error("health sample stdout must be JSON");
  try {
    return JSON.parse(candidate);
  } catch {
    throw new Error("health sample stdout must be JSON");
  }
}

function extractJsonObject(text) {
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  return text.slice(start, end + 1);
}

function healthFailureDetail(result) {
  const err = String(result.stderr || "").trim();
  const out = String(result.stdout || "").trim();
  return err || out || `health sample exited ${result.exitCode}`;
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
