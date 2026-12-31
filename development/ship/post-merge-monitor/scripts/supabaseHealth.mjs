import {
  BASELINE_WINDOW_MS,
  HEALTH_SAMPLE_DELAY_MS,
  HTTP_TIMEOUT_MS,
  SAMPLE_WINDOW_MS,
  loadConfig,
} from "./config.mjs";
import { compareHealthWindows } from "./healthCompare.mjs";

const API_BASE = "https://api.supabase.com/v1";
export const LOG_ENDPOINT = "GET /v1/projects/{ref}/analytics/endpoints/logs";

const EDGE_ERROR_SQL = `
select
  concat(
    coalesce(log_attributes['request.pathname'], ''),
    ':',
    toString(toInt64OrZero(log_attributes['response.status_code']))
  ) as signature,
  count() as n
from logs
where source = 'function_edge_logs'
  and toInt64OrZero(log_attributes['response.status_code']) >= 500
group by signature
order by n desc
limit 50
`;

const POSTGRES_ERROR_SQL = `
select
  substring(
    replaceRegexpAll(
      event_message,
      '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}',
      '<uuid>'
    ),
    1,
    160
  ) as signature,
  count() as n
from logs
where source = 'postgres_logs'
  and positionCaseInsensitive(event_message, 'ERROR') > 0
group by signature
order by n desc
limit 50
`;

export async function runProdHealthStage(input) {
  const cfg = input.config || loadConfig(input.env || process.env);
  const token = requireToken(input?.token);
  const projectRef = String(input.projectRef || cfg.prodProjectRef || "");
  if (!projectRef) throw new Error("SUPABASE_PROJECT_REF is required");
  const fetchImpl = input.fetch || globalThis.fetch;
  const sleep = input.sleep || defaultSleep;
  await waitForSampleDelay(input, sleep, cfg);
  const windows = healthWindows(input, cfg);
  const baseline = await readErrorWindow({ token, fetch: fetchImpl, projectRef, cfg, ...windows.baseline });
  const sample = await readErrorWindow({ token, fetch: fetchImpl, projectRef, cfg, ...windows.sample });
  const compare = compareHealthWindows({
    baseline,
    sample,
    rules: { multiplier: cfg.errorRateMultiplier, minCount: cfg.minErrorCount },
  });
  return {
    ok: compare.ok,
    endpoint: LOG_ENDPOINT,
    projectRef,
    baseline,
    sample,
    compare,
    reason: compare.reason,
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

async function readErrorWindow({ token, fetch, projectRef, cfg, startMs, endMs }) {
  const window = {
    start: new Date(startMs).toISOString(),
    end: new Date(endMs).toISOString(),
  };
  const edge = await logsQuery({ token, fetch, projectRef, cfg, window, sql: EDGE_ERROR_SQL });
  const postgres = await logsQuery({ token, fetch, projectRef, cfg, window, sql: POSTGRES_ERROR_SQL });
  const signatures = [...asSignatures(edge, "edge"), ...asSignatures(postgres, "postgres")];
  return {
    windowMs: Math.max(1, endMs - startMs),
    windowStart: window.start,
    windowEnd: window.end,
    errorCount: signatures.reduce((sum, row) => sum + row.count, 0),
    signatures,
  };
}

function asSignatures(rows, kind) {
  return (Array.isArray(rows) ? rows : [])
    .map((row) => ({
      signature: `${kind}:${String(row.signature || "").trim()}`,
      count: Number(row.n ?? 0),
    }))
    .filter((row) => row.signature.length > kind.length + 1 && row.count > 0);
}

async function logsQuery({ token, fetch, projectRef, cfg, window, sql }) {
  const url = new URL(`${API_BASE}/projects/${projectRef}/analytics/endpoints/logs`);
  url.searchParams.set("iso_timestamp_start", window.start);
  url.searchParams.set("iso_timestamp_end", window.end);
  url.searchParams.set("sql", sql);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(cfg.httpTimeoutMs || HTTP_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Supabase logs read failed: ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(`Supabase logs query failed: ${String(body.error).slice(0, 180)}`);
  return body.result ?? [];
}

function requireToken(token) {
  if (!token) throw new Error("SUPABASE_ACCESS_TOKEN is required");
  return String(token);
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
