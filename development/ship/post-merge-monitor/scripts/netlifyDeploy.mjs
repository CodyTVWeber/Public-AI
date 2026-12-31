import { DEPLOY_POLL_MS, DEPLOY_WAIT_MS, HTTP_TIMEOUT_MS, loadConfig } from "./config.mjs";
import { deployStageState, selectProductionDeploy } from "./deployMatch.mjs";

const NETLIFY_API = "https://api.netlify.com/api/v1";

export async function waitForProductionDeploy(input) {
  const cfg = input.config || loadConfig(input.env || process.env);
  const token = requireToken(input?.token, "NETLIFY_AUTH_TOKEN");
  const sha = requireSha(input?.sha);
  const fetchImpl = input.fetch || globalThis.fetch;
  const siteId = await resolveSiteId({
    token,
    siteId: input.siteId || cfg.netlifySiteId,
    siteName: cfg.netlifySiteName,
    productionAppUrl: cfg.productionAppUrl,
    fetch: fetchImpl,
    timeoutMs: cfg.httpTimeoutMs,
  });
  return pollUntilReady({
    token,
    siteId,
    sha,
    fetch: fetchImpl,
    sleep: input.sleep || defaultSleep,
    now: input.now || Date.now,
    waitMs: Number(input.waitMs ?? cfg.deployWaitMs ?? DEPLOY_WAIT_MS),
    pollMs: Number(input.pollMs ?? cfg.deployPollMs ?? DEPLOY_POLL_MS),
    fallbackUrl: cfg.productionAppUrl,
    timeoutMs: cfg.httpTimeoutMs,
  });
}

export async function resolveSiteId(input) {
  if (input?.siteId) return String(input.siteId);
  const token = requireToken(input?.token, "NETLIFY_AUTH_TOKEN");
  const siteName = String(input?.siteName || "");
  if (!siteName) throw new Error("NETLIFY_SITE_ID or NETLIFY_SITE_NAME is required");
  const fetchImpl = input.fetch || globalThis.fetch;
  const response = await fetchImpl(`${NETLIFY_API}/sites?filter=${encodeURIComponent(siteName)}`, {
    headers: netlifyHeaders(token),
    signal: AbortSignal.timeout(input.timeoutMs || HTTP_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Netlify sites lookup failed: ${response.status}`);
  const sites = await response.json();
  const match = (Array.isArray(sites) ? sites : []).find((site) =>
    siteMatchesProduction(site, siteName, input.productionAppUrl),
  );
  if (!match?.id) throw new Error(`Netlify site not found for ${siteName}`);
  return String(match.id);
}

async function pollUntilReady(pace) {
  const started = pace.now();
  while (pace.now() - started < pace.waitMs) {
    const deploy = await readMatchingDeploy(pace);
    const state = deployStageState(deploy);
    if (state === "ready") {
      return readyResult({
        deploy,
        siteId: pace.siteId,
        startedAt: started,
        finishedAt: pace.now(),
        fallbackUrl: pace.fallbackUrl,
      });
    }
    if (state === "error") throw new Error(`Netlify production deploy error for ${pace.sha}`);
    await pace.sleep(Math.min(pace.pollMs, pace.waitMs - (pace.now() - started)));
  }
  throw new Error(`Timed out waiting for Netlify production deploy ${pace.sha}`);
}

function siteMatchesProduction(site, siteName, productionAppUrl) {
  const name = String(site?.name || "");
  const url = String(site?.ssl_url || site?.url || "").replace(/\/$/, "");
  const expected = String(productionAppUrl || "").replace(/\/$/, "");
  return name === siteName || (expected && url === expected);
}

async function readMatchingDeploy({ token, siteId, sha, fetch, timeoutMs }) {
  const response = await fetch(`${NETLIFY_API}/sites/${siteId}/deploys?per_page=50`, {
    headers: netlifyHeaders(token),
    signal: AbortSignal.timeout(timeoutMs || HTTP_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`Netlify deploys list failed: ${response.status}`);
  return selectProductionDeploy(await response.json(), sha);
}

function readyResult({ deploy, siteId, startedAt, finishedAt, fallbackUrl }) {
  return {
    ok: true,
    siteId,
    deployId: String(deploy.id),
    url: String(deploy.ssl_url || deploy.url || fallbackUrl || ""),
    commitRef: String(deploy.commit_ref),
    state: "ready",
    waitedMs: finishedAt - startedAt,
  };
}

function requireToken(token, name) {
  if (!token) throw new Error(`${name} is required`);
  return String(token);
}

function requireSha(sha) {
  if (!sha) throw new Error("sha is required");
  return String(sha);
}

function netlifyHeaders(token) {
  return { Authorization: `Bearer ${token}`, Accept: "application/json" };
}

function defaultSleep(ms) {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}
