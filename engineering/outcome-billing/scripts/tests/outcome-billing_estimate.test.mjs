import { test } from "node:test";
import assert from "node:assert/strict";
import { runScript } from "./outcome-billing_support.mjs";

const SCRIPT = "outcome-billing_estimate.mjs";

test("applies rework, margin, and infra", () => {
  const result = runScript(SCRIPT, {
    human_hours: 6,
    rework_allowance_hours: 2,
    loaded_hourly_usd: 100,
    margin: 0.25,
    ai_infra_usd: 40,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    human_judgment_usd: 1000,
    ai_infra_usd: 40,
    fixed_bill_usd: 1040,
    status: "estimated",
  });
});

test("zero inputs bill zero", () => {
  const result = runScript(SCRIPT, {
    human_hours: 0,
    rework_allowance_hours: 0,
    loaded_hourly_usd: 0,
    margin: 0,
    ai_infra_usd: 0,
  });
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.fixed_bill_usd, 0);
  assert.equal(out.status, "estimated");
});

test("negative hours exit reject", () => {
  const result = runScript(SCRIPT, {
    human_hours: -1,
    rework_allowance_hours: 0,
    loaded_hourly_usd: 10,
    margin: 0,
    ai_infra_usd: 0,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /human_hours/);
});

test("missing rate exits reject", () => {
  const result = runScript(SCRIPT, {
    human_hours: 1,
    rework_allowance_hours: 0,
    margin: 0,
    ai_infra_usd: 0,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /loaded_hourly_usd/);
});
