export const MONITOR_REVERT_LABEL = "monitor-revert";
export const USER_AGENT = "public-ai-post-merge-monitor";

export const DEPLOY_WAIT_MS = 15 * 60 * 1000;
export const DEPLOY_POLL_MS = 15_000;
export const HEALTH_SAMPLE_DELAY_MS = 20 * 60 * 1000;
export const BASELINE_WINDOW_MS = 60 * 60 * 1000;
export const SAMPLE_WINDOW_MS = 20 * 60 * 1000;
export const HTTP_TIMEOUT_MS = 30_000;

export const ERROR_RATE_MULTIPLIER = 2;
export const MIN_ERROR_COUNT = 5;

const ROUTE_ID_PREFIX = "route-";

export const DEFAULT_HTML_SHELL_MARKERS = Object.freeze(['id="root"']);
export const DEFAULT_ERROR_PAGE_MARKERS = Object.freeze([
  "Page not found",
  "Internal Server Error",
  "Application Error",
]);

export function loadConfig(env = process.env) {
  return {
    ...identityConfig(env),
    ...timingConfig(env),
    ...thresholdConfig(env),
    ...markerConfig(env),
  };
}

export function parseRoutes(raw) {
  if (!raw) return [];
  return routesFromRaw(String(raw).trim());
}

function identityConfig(env) {
  return {
    productionAppUrl: str(env.PRODUCTION_APP_URL),
    netlifySiteName: str(env.NETLIFY_SITE_NAME),
    netlifySiteId: str(env.NETLIFY_SITE_ID),
    prodProjectRef: str(env.SUPABASE_PROJECT_REF),
    pingLogin: str(env.MONITOR_PING_LOGIN),
    skipDeploy: truthy(env.SKIP_DEPLOY),
    skipHealth: truthy(env.SKIP_HEALTH),
    skipSmoke: truthy(env.SKIP_SMOKE),
  };
}

function timingConfig(env) {
  return {
    deployWaitMs: num(env.DEPLOY_WAIT_MS, DEPLOY_WAIT_MS),
    deployPollMs: num(env.DEPLOY_POLL_MS, DEPLOY_POLL_MS),
    healthSampleDelayMs: num(env.HEALTH_SAMPLE_DELAY_MS, HEALTH_SAMPLE_DELAY_MS),
    baselineWindowMs: num(env.BASELINE_WINDOW_MS, BASELINE_WINDOW_MS),
    sampleWindowMs: num(env.SAMPLE_WINDOW_MS, SAMPLE_WINDOW_MS),
    httpTimeoutMs: num(env.HTTP_TIMEOUT_MS, HTTP_TIMEOUT_MS),
  };
}

function thresholdConfig(env) {
  return {
    errorRateMultiplier: num(env.ERROR_RATE_MULTIPLIER, ERROR_RATE_MULTIPLIER),
    minErrorCount: num(env.MIN_ERROR_COUNT, MIN_ERROR_COUNT),
    smokeRoutes: parseRoutes(env.SMOKE_ROUTES),
  };
}

function markerConfig(env) {
  return {
    htmlShellMarkers: parseList(env.HTML_SHELL_MARKERS, DEFAULT_HTML_SHELL_MARKERS),
    errorPageMarkers: parseList(env.ERROR_PAGE_MARKERS, DEFAULT_ERROR_PAGE_MARKERS),
  };
}

function routesFromRaw(trimmed) {
  if (trimmed.startsWith("[")) return parseRouteJson(trimmed);
  return csvRoutes(trimmed);
}

function csvRoutes(trimmed) {
  return splitCsvPaths(trimmed).map((path, index) => ({
    id: routeId(index),
    path: normalizePath(path),
  }));
}

function splitCsvPaths(trimmed) {
  return trimmed
    .split(",")
    .map((path) => path.trim())
    .filter(Boolean);
}

function parseRouteJson(raw) {
  const rows = JSON.parse(raw);
  if (!Array.isArray(rows)) throw new Error("SMOKE_ROUTES JSON must be an array");
  return rows.map((row, index) => normalizeRoute(row, index));
}

function normalizeRoute(row, index) {
  if (typeof row === "string") {
    return { id: routeId(index), path: normalizePath(row) };
  }
  const path = normalizePath(row?.path || "/");
  return { id: String(row?.id || routeId(index)), path, mapsFrom: row?.mapsFrom };
}

function routeId(index) {
  return `${ROUTE_ID_PREFIX}${index + 1}`;
}

function normalizePath(path) {
  const value = String(path || "/");
  return value.startsWith("/") ? value : `/${value}`;
}

function parseList(raw, fallback) {
  if (!raw) return [...fallback];
  return listFromRaw(String(raw).trim(), fallback);
}

function listFromRaw(trimmed, fallback) {
  if (trimmed.startsWith("[")) return jsonList(trimmed, fallback);
  return splitPipeList(trimmed);
}

function jsonList(trimmed, fallback) {
  const rows = JSON.parse(trimmed);
  return Array.isArray(rows) ? rows.map(String) : [...fallback];
}

function splitPipeList(trimmed) {
  return trimmed
    .split("|")
    .map((part) => part.trim())
    .filter(Boolean);
}

function str(value) {
  return value == null ? "" : String(value).trim();
}

function num(value, fallback) {
  if (value == null || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function truthy(value) {
  const text = String(value || "")
    .trim()
    .toLowerCase();
  return text === "1" || text === "true" || text === "yes";
}
