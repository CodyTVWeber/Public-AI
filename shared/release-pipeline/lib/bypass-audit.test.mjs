import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { auditBypass } from "./bypass-audit.mjs";
import { applyDefaults } from "./defaults.mjs";
import { bypassState } from "./bypass-flag.mjs";

test("committed flag defaults to off in sandbox", () => {
  const root = sandbox("off");
  assert.equal(bypassState(root, applyDefaults({})), "off");
});

test("audit fails when repository variable exists", () => {
  const root = sandbox("off");
  const result = auditBypass({
    root,
    config: applyDefaults({}),
    env: {},
    repoVars: { GATE_BYPASS: "on" },
  });
  assert.equal(result.ok, false);
  assert.equal(result.committed, "off");
});

test("audit passes with no variable", () => {
  const root = sandbox("off");
  const result = auditBypass({ root, config: applyDefaults({}), env: {}, repoVars: {} });
  assert.equal(result.ok, true);
});

function sandbox(value) {
  const root = mkdtempSync(join(tmpdir(), "rp-bypass-"));
  mkdirSync(join(root, "release"), { recursive: true });
  writeFileSync(join(root, "release/pipeline.conf"), `GATE_BYPASS=${value}\n`);
  return root;
}
