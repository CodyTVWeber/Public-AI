import { HTTP_TIMEOUT_MS, USER_AGENT, loadConfig } from "./config.mjs";

const HTTP_OK = 200;

export async function runSmokeChecks(input = {}) {
  const cfg = input.config || loadConfig(input.env || process.env);
  const baseUrl = String(input.baseUrl || cfg.productionAppUrl).replace(/\/$/, "");
  const routes = input.routes || cfg.smokeRoutes;
  if (!baseUrl) return { ok: false, results: [], reason: "PRODUCTION_APP_URL is required for smoke" };
  if (!routes.length) return { ok: false, results: [], reason: "SMOKE_ROUTES is required for smoke" };
  const fetchImpl = input.fetch || globalThis.fetch;
  const results = [];
  for (const route of routes) {
    results.push(await checkRoute({ baseUrl, route, fetchImpl, cfg }));
  }
  return smokeOutcome(results);
}

export function joinSmokeUrl(baseUrl, path) {
  const root = String(baseUrl || "").replace(/\/+$/, "");
  const route = normalizeRoutePath(path);
  if (!root) return route;
  if (route === "/") return `${root}/`;
  if (baseAlreadyHasRoute(root, route)) {
    return route.endsWith("/") ? `${root}/` : root;
  }
  return `${root}${route}`;
}

export function evaluateSmokeBody(body, status, markers = {}) {
  if (status !== HTTP_OK) return { ok: false, reason: `HTTP ${status}` };
  const text = String(body || "");
  const shell = markers.htmlShellMarkers || ['id="root"'];
  const errors = markers.errorPageMarkers || [];
  if (!shell.every((marker) => text.includes(marker))) {
    return { ok: false, reason: "missing HTML shell markers" };
  }
  const errorHit = errors.find((marker) => text.includes(marker));
  if (errorHit) return { ok: false, reason: `error page marker: ${errorHit}` };
  return { ok: true, reason: "ok" };
}

function smokeOutcome(results) {
  const failed = results.filter((row) => !row.ok);
  return {
    ok: failed.length === 0,
    results,
    reason: failed.length === 0 ? "smoke passed" : failed.map((row) => row.reason).join("; "),
  };
}

async function checkRoute({ baseUrl, route, fetchImpl, cfg }) {
  const url = joinSmokeUrl(baseUrl, route.path);
  const fetched = await readSmokeResponse({ url, fetchImpl, timeoutMs: cfg.httpTimeoutMs });
  if (!fetched.ok) {
    return { id: route.id, path: route.path, url, ok: false, reason: fetched.reason };
  }
  const verdict = evaluateSmokeBody(fetched.body, fetched.status, cfg);
  return { id: route.id, path: route.path, url, status: fetched.status, ...verdict };
}

async function readSmokeResponse({ url, fetchImpl, timeoutMs }) {
  try {
    return await requestSmokePage({ url, fetchImpl, timeoutMs });
  } catch (error) {
    return { ok: false, reason: error instanceof Error ? error.message : String(error) };
  }
}

async function requestSmokePage({ url, fetchImpl, timeoutMs }) {
  const response = await fetchImpl(url, {
    method: "GET",
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs || HTTP_TIMEOUT_MS),
    headers: { Accept: "text/html", "User-Agent": USER_AGENT },
  });
  return { ok: true, status: response.status, body: await response.text() };
}

function normalizeRoutePath(path) {
  const raw = String(path || "");
  if (!raw || raw === "/") return "/";
  return raw.startsWith("/") ? raw : `/${raw}`;
}

function baseAlreadyHasRoute(root, route) {
  try {
    const basePath = new URL(root).pathname.replace(/\/+$/, "") || "/";
    const routePath = route.replace(/\/+$/, "") || "/";
    if (routePath === "/") return false;
    return basePath === routePath || basePath.endsWith(routePath);
  } catch {
    return false;
  }
}
