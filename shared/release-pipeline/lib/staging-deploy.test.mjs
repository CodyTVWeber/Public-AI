import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { stagingDeploy } from "./staging-deploy.mjs";
import { applyDefaults } from "./defaults.mjs";

test("plan-only does not run deploy command", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-sdep-"));
  writeFileSync(join(root, "deploy.sh"), "#!/usr/bin/env bash\necho ran > ran.txt\n");
  const config = applyDefaults({ staging: { deploy_command: "bash deploy.sh" } });
  const result = stagingDeploy(root, config, false);
  assert.equal(result.plan, true);
});

test("failed deploy keeps previous", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-sdep-fail-"));
  const config = applyDefaults({ staging: { deploy_command: "false" } });
  const result = stagingDeploy(root, config, true);
  assert.equal(result.ok, false);
  assert.match(result.reason, /previous staging/);
});

test("required report failure blocks deploy", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-sdep-rep-"));
  const config = applyDefaults({
    staging: { deploy_command: "true" },
    pre_deploy_report: { command: "false", required: true },
  });
  const result = stagingDeploy(root, config, true);
  assert.equal(result.ok, false);
  assert.match(result.reason, /report/);
});
