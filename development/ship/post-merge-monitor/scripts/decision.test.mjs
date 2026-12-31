import assert from "node:assert/strict";
import { test } from "node:test";
import { compareHealthWindows } from "./healthCompare.mjs";
import { isMonitorRevertBlocked } from "./revertDecision.mjs";
import { evaluateSmokeBody, joinSmokeUrl } from "./smoke.mjs";
import { parseRoutes, loadConfig } from "./config.mjs";
import { parseDeployCheckOutput } from "./deployCheck.mjs";
import { parseHealthSampleOutput } from "./healthSample.mjs";

const shellHtml = '<!doctype html><title>App</title><div id="root"></div>';

test("AC-2 parseDeployCheckOutput reads JSON url and plain URL line", () => {
  assert.equal(parseDeployCheckOutput('{"ok":true,"url":"https://example.test"}').url, "https://example.test");
  assert.equal(parseDeployCheckOutput("noise\nhttps://example.test/app\n").url, "https://example.test/app");
  assert.throws(() => parseDeployCheckOutput('{"ok":false,"detail":"not live"}'));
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

test("AC-4 parseHealthSampleOutput reads generic signature JSON", () => {
  const parsed = parseHealthSampleOutput(
    JSON.stringify({
      errorCount: 3,
      windowMs: 1000,
      signatures: [{ signature: "a:500", count: 2 }, { signature: "b:500", count: 1 }],
    }),
    1000,
  );
  assert.equal(parsed.errorCount, 3);
  assert.equal(parsed.signatures.length, 2);
});

test("AC-5 isMonitorRevertBlocked blocks labeled PRs", () => {
  const blocked = isMonitorRevertBlocked({ labels: ["monitor-revert"] });
  assert.equal(blocked?.eligible, false);
  assert.match(blocked.reason, /monitor-revert/);
  assert.equal(isMonitorRevertBlocked({ labels: ["other"] }), null);
});

test("AC-4 joinSmokeUrl treats url as site root and avoids doubling a route", () => {
  assert.equal(
    joinSmokeUrl("https://example.test/app", "/homeschool/"),
    "https://example.test/app/homeschool/",
  );
  assert.equal(
    joinSmokeUrl("https://example.test/app/homeschool", "/homeschool/"),
    "https://example.test/app/homeschool/",
  );
  assert.equal(joinSmokeUrl("https://example.test/app", "/"), "https://example.test/app/");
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

test("AC-1 loadConfig reads commands without vendor defaults", () => {
  const cfg = loadConfig({
    PRODUCTION_APP_URL: "https://example.test",
    MONITOR_PING_LOGIN: "owner",
    SMOKE_ROUTES: "/,/login",
    DEPLOY_CHECK_COMMAND: "node scripts/wait.mjs",
    HEALTH_SAMPLE_COMMAND: "node scripts/sample.mjs",
    HTML_SHELL_MARKERS: 'id="root"|Example App',
  });
  assert.equal(cfg.productionAppUrl, "https://example.test");
  assert.equal(cfg.deployCheckCommand, "node scripts/wait.mjs");
  assert.equal(cfg.healthSampleCommand, "node scripts/sample.mjs");
  assert.equal(cfg.pingLogin, "owner");
  assert.deepEqual(
    cfg.smokeRoutes.map((row) => row.path),
    ["/", "/login"],
  );
  const empty = loadConfig({});
  assert.equal(empty.deployCheckCommand, "");
  assert.equal(empty.healthSampleCommand, "");
  assert.equal(empty.productionAppUrl, "");
  assert.deepEqual(parseRoutes('[{"id":"home","path":"/"}]'), [{ id: "home", path: "/", mapsFrom: undefined }]);
});
