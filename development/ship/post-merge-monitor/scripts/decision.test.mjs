import assert from "node:assert/strict";
import { test } from "node:test";
import { selectProductionDeploy, deployStageState } from "./deployMatch.mjs";
import { compareHealthWindows } from "./healthCompare.mjs";
import { shouldOpenRevertPr, isMonitorRevertBlocked } from "./revertDecision.mjs";
import { evaluateSmokeBody } from "./smoke.mjs";
import { parseRoutes, loadConfig } from "./config.mjs";

const shellHtml = '<!doctype html><title>App</title><div id="root"></div>';

test("AC-2 selectProductionDeploy matches production commit_ref", () => {
  const deploy = selectProductionDeploy(
    [
      { id: "preview", context: "deploy-preview", commit_ref: "abc", created_at: "2026-12-31T01:00:00Z" },
      { id: "prod-old", context: "production", commit_ref: "zzz", created_at: "2026-12-31T02:00:00Z" },
      { id: "prod", context: "production", commit_ref: "abc", created_at: "2026-12-31T03:00:00Z" },
    ],
    "abc",
  );
  assert.equal(deploy?.id, "prod");
});

test("AC-2 selectProductionDeploy returns null without production match", () => {
  assert.equal(
    selectProductionDeploy(
      [{ id: "x", context: "deploy-preview", commit_ref: "abc", created_at: "2026-12-31T01:00:00Z" }],
      "abc",
    ),
    null,
  );
});

test("AC-2 deployStageState maps ready and error", () => {
  assert.equal(deployStageState({ state: "ready" }), "ready");
  assert.equal(deployStageState({ state: "error" }), "error");
  assert.equal(deployStageState({ state: "building" }), "pending");
  assert.equal(deployStageState(null), "pending");
});

test("AC-4 compareHealthWindows fails on new error signatures", () => {
  const result = compareHealthWindows({
    baseline: {
      errorCount: 2,
      windowMs: 60 * 60 * 1000,
      signatures: [{ signature: "edge:/fn:500", count: 2 }],
    },
    sample: {
      errorCount: 1,
      windowMs: 20 * 60 * 1000,
      signatures: [{ signature: "edge:/new:500", count: 1 }],
    },
  });
  assert.equal(result.ok, false);
  assert.ok(result.newSignatures.includes("edge:/new:500"));
});

test("AC-4 compareHealthWindows fails when sample rate exceeds multiplier with min count", () => {
  const result = compareHealthWindows({
    baseline: { errorCount: 4, windowMs: 60 * 60 * 1000, signatures: [] },
    sample: { errorCount: 10, windowMs: 20 * 60 * 1000, signatures: [] },
  });
  assert.equal(result.ok, false);
  assert.equal(result.rateRegression, true);
});

test("AC-4 compareHealthWindows passes when sample count is below the minimum", () => {
  const result = compareHealthWindows({
    baseline: { errorCount: 0, windowMs: 60 * 60 * 1000, signatures: [] },
    sample: { errorCount: 3, windowMs: 20 * 60 * 1000, signatures: [] },
  });
  assert.equal(result.ok, true);
});

test("AC-5 shouldOpenRevertPr opens only on monitor failure with a sha", () => {
  assert.equal(shouldOpenRevertPr({ monitorFailed: true, sha: "abc" }).open, true);
  assert.equal(shouldOpenRevertPr({ monitorFailed: false, sha: "abc" }).open, false);
  assert.equal(shouldOpenRevertPr({ monitorFailed: true, sha: "" }).open, false);
  assert.equal(shouldOpenRevertPr({ monitorFailed: true, sha: "abc", alreadyOpen: true }).open, false);
});

test("AC-5 isMonitorRevertBlocked blocks labeled PRs", () => {
  const blocked = isMonitorRevertBlocked({ labels: ["monitor-revert"] });
  assert.equal(blocked?.eligible, false);
  assert.match(blocked.reason, /monitor-revert/);
  assert.equal(isMonitorRevertBlocked({ labels: ["other"] }), null);
});

test("AC-3 evaluateSmokeBody requires 200, shell markers, and no error page", () => {
  assert.equal(evaluateSmokeBody(shellHtml, 200).ok, true);
  assert.equal(evaluateSmokeBody(shellHtml, 500).ok, false);
  assert.equal(evaluateSmokeBody("<html>no shell</html>", 200).ok, false);
  assert.equal(
    evaluateSmokeBody(`${shellHtml}Page not found`, 200, {
      htmlShellMarkers: ['id="root"'],
      errorPageMarkers: ["Page not found"],
    }).ok,
    false,
  );
});

test("AC-1 loadConfig and parseRoutes read env without product defaults", () => {
  const cfg = loadConfig({
    PRODUCTION_APP_URL: "https://example.test",
    NETLIFY_SITE_NAME: "example-site",
    SUPABASE_PROJECT_REF: "exampleref",
    MONITOR_PING_LOGIN: "owner",
    SMOKE_ROUTES: "/,/login",
    HTML_SHELL_MARKERS: 'id="root"|Example App',
  });
  assert.equal(cfg.productionAppUrl, "https://example.test");
  assert.equal(cfg.netlifySiteName, "example-site");
  assert.equal(cfg.prodProjectRef, "exampleref");
  assert.equal(cfg.pingLogin, "owner");
  assert.deepEqual(
    cfg.smokeRoutes.map((row) => row.path),
    ["/", "/login"],
  );
  assert.deepEqual(cfg.htmlShellMarkers, ['id="root"', "Example App"]);
  assert.deepEqual(parseRoutes('[{"id":"home","path":"/"}]'), [{ id: "home", path: "/", mapsFrom: undefined }]);
  const empty = loadConfig({});
  assert.equal(empty.productionAppUrl, "");
  assert.equal(empty.netlifySiteName, "");
  assert.equal(empty.prodProjectRef, "");
  assert.equal(empty.pingLogin, "");
});
