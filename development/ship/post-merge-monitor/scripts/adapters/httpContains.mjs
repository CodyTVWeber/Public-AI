#!/usr/bin/env node
import { loadConfig } from "../config.mjs";

const POLL_MS = 15_000;

export async function waitUntilBodyContains(input = {}) {
  const env = input.env || process.env;
  const cfg = input.config || loadConfig(env);
  const url = String(input.url || env.DEPLOY_PROBE_URL || cfg.productionAppUrl || "").replace(/\/$/, "");
  const needle = String(input.needle || env.DEPLOY_PROBE_NEEDLE || env.MONITOR_SHA || "");
  if (!url) throw new Error("DEPLOY_PROBE_URL or PRODUCTION_APP_URL is required");
  if (!needle) throw new Error("DEPLOY_PROBE_NEEDLE or MONITOR_SHA is required");
  const waitMs = Number(input.waitMs ?? env.DEPLOY_WAIT_MS ?? 15 * 60 * 1000);
  const pollMs = Number(input.pollMs ?? env.DEPLOY_POLL_MS ?? POLL_MS);
  const fetchImpl = input.fetch || globalThis.fetch;
  const sleep = input.sleep || defaultSleep;
  const now = input.now || Date.now;
  const started = now();
  while (now() - started < waitMs) {
    const hit = await probeOnce({ url, needle, fetchImpl, timeoutMs: cfg.httpTimeoutMs });
    if (hit) {
      return printDeployResult({
        url: siteRootUrl(env, cfg) || url,
        detail: `body contains ${needle} at ${url}`,
      });
    }
    await sleep(Math.min(pollMs, waitMs - (now() - started)));
  }
  throw new Error(`Timed out waiting for ${url} to contain ${needle}`);
}

function siteRootUrl(env, cfg) {
  return String(env.PRODUCTION_APP_URL || cfg.productionAppUrl || "").replace(/\/$/, "");
}

async function probeOnce({ url, needle, fetchImpl, timeoutMs }) {
  try {
    const response = await fetchImpl(url, {
      method: "GET",
      redirect: "follow",
      signal: AbortSignal.timeout(timeoutMs || 30_000),
      headers: { Accept: "text/html,application/json;q=0.9,*/*;q=0.8" },
    });
    if (!response.ok) return false;
    const body = await response.text();
    return body.includes(needle);
  } catch {
    return false;
  }
}

function printDeployResult(result) {
  const payload = { ok: true, url: result.url, detail: result.detail };
  console.log(JSON.stringify(payload));
  return payload;
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

const invokedDirectly = process.argv[1]?.endsWith("httpContains.mjs");
if (invokedDirectly) {
  waitUntilBodyContains()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    });
}
