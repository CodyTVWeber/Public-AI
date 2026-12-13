import { test } from "node:test";
import assert from "node:assert/strict";
import { runScript } from "./outcome-billing_support.mjs";

const SCRIPT = "outcome-billing_gate.mjs";

test("opens when the contract is formed and agreed", () => {
  const result = runScript(SCRIPT, { contract_formed: true, status: "agreed", fixed_bill_usd: 1040 });
  assert.equal(result.status, 0, result.stderr);
  const out = JSON.parse(result.stdout);
  assert.equal(out.open, true);
  assert.equal(out.fixed_bill_usd, 1040);
});

test("stays shut while the bill is estimated", () => {
  const result = runScript(SCRIPT, { contract_formed: true, status: "estimated", fixed_bill_usd: 1040 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not agreed/);
});

test("stays shut when the contract is not formed", () => {
  const result = runScript(SCRIPT, { contract_formed: false, status: "agreed", fixed_bill_usd: 1040 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not formed/);
});

test("stays shut when the price is missing", () => {
  const result = runScript(SCRIPT, { contract_formed: true, status: "agreed" });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /fixed_bill_usd/);
});

test("stays shut on a negative price", () => {
  const result = runScript(SCRIPT, { contract_formed: true, status: "agreed", fixed_bill_usd: -1 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /fixed_bill_usd/);
});

test("string true does not form the contract", () => {
  const result = runScript(SCRIPT, { contract_formed: "true", status: "agreed", fixed_bill_usd: 0 });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /not formed/);
});
