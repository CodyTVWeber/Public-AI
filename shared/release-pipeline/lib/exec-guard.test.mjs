import assert from "node:assert/strict";
import test from "node:test";
import { guardExecute } from "./exec-guard.mjs";
import { applyDefaults } from "./defaults.mjs";

const config = applyDefaults({});

test("execute refused without operator", () => {
  const result = guardExecute({ config, env: ready({ RELEASE_OPERATOR: "" }), productionRunner: false });
  assert.match(result.reason, /operator/);
});

test("execute refused without controlled-host flag", () => {
  const result = guardExecute({ config, env: ready({ RELEASE_CONTROLLED_HOST: "" }), productionRunner: false });
  assert.match(result.reason, /controlled-host/);
});

test("execute refused in CI context", () => {
  const result = guardExecute({ config, env: ready({ CI: "true" }), productionRunner: false });
  assert.match(result.reason, /CI/);
});

test("execute refused without target", () => {
  const result = guardExecute({ config, env: ready({ RELEASE_TARGET: "" }), productionRunner: false });
  assert.match(result.reason, /target/);
});

test("execute refused without backup location", () => {
  const result = guardExecute({ config, env: ready({ RELEASE_BACKUP: "" }), productionRunner: false });
  assert.match(result.reason, /backup/);
});

test("execute refused with production path overrides", () => {
  const result = guardExecute({ config, env: ready({ RELEASE_FLAG_FILE: "other" }), productionRunner: false });
  assert.match(result.reason, /path overrides/);
});

test("execute refused outside window", () => {
  const result = guardExecute({ config, env: ready({}), productionRunner: false, outsideWindow: true });
  assert.match(result.reason, /window/);
});

test("ready execute passes", () => {
  assert.equal(guardExecute({ config, env: ready({}), productionRunner: false }).ok, true);
});

function ready(extra) {
  return {
    RELEASE_OPERATOR: "operator-a",
    RELEASE_CONTROLLED_HOST: "1",
    RELEASE_TARGET: "prod",
    RELEASE_BACKUP: "backup",
    ...extra,
  };
}
