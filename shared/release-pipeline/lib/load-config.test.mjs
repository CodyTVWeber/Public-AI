import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { applyDefaults, defaultConfig } from "./defaults.mjs";
import { loadConfig, parseConfig, validateRaw } from "./load-config.mjs";
import { configPath } from "./config-path.mjs";
import { secretErrors } from "./secrets-check.mjs";

test("unknown key fails", () => {
  assert.throws(() => parseConfig('{"schema_version":1,"extra":true}'), /unknown/);
});

test("nested unknown key fails", () => {
  assert.throws(() => parseConfig('{"gate":{"nope":1}}'), /unknown/);
});

test("defaults are safe", () => {
  const loaded = parseConfig("{}");
  const safe = defaultConfig();
  assert.equal(loaded.production.auto_deploy, "off");
  assert.equal(loaded.bypass, "off");
  assert.equal(loaded.gate.require_staging_evidence, true);
  assert.equal(loaded.per_deploy, true);
  assert.equal(loaded.pre_deploy_report.required, false);
  assert.deepEqual(loaded.approver_names, []);
  assert.equal(safe.production.auto_deploy, "off");
});

test("named report defaults to required", () => {
  const loaded = parseConfig('{"pre_deploy_report":{"command":"scripts/session-report.sh"}}');
  assert.equal(loaded.pre_deploy_report.required, true);
});

test("secrets absent from keys and values", () => {
  assert.deepEqual(secretErrors({ password: "x" }).length > 0, true);
  assert.throws(() => parseConfig('{"approval_form":"password=hidden"}'), /secret/);
  const example = parseConfig(JSON.stringify({ schema_version: 1 }));
  assert.deepEqual(secretErrors(example), []);
});

test("consumer keys accepted", () => {
  const loaded = parseConfig(JSON.stringify({
    approver_names: ["owner-a"],
    approval_form: "release/form.txt",
    per_deploy: true,
    bypass: "off",
    deliver_to: "release/out",
    contents: ["instructions"],
  }));
  assert.deepEqual(loaded.approver_names, ["owner-a"]);
  assert.equal(loaded.approval_form, "release/form.txt");
  assert.equal(loaded.deliver_to, "release/out");
});

test("bypass on in config fails", () => {
  assert.throws(() => parseConfig('{"bypass":"on"}'), /does not match|allowed/);
});

test("bypass object maps flag file", () => {
  const loaded = parseConfig('{"bypass":{"flag_file":"release/flag.conf","flag_key":"GATE_BYPASS","value":"off"}}');
  assert.equal(loaded.gate.flag_file, "release/flag.conf");
  assert.equal(loaded.bypass, "off");
});

test("loadConfig reads default path", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-config-"));
  writeFileSync(join(root, "release-pipeline.json"), '{"schema_version":1}\n');
  const loaded = loadConfig(root);
  assert.equal(loaded.schema_version, 1);
});

test("committed path override", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-path-"));
  spawnSync("git", ["init", "-q"], { cwd: root });
  mkdirSync(join(root, "cfg"));
  writeFileSync(join(root, "cfg", "pipeline.json"), '{"schema_version":1}\n');
  writeFileSync(join(root, "release-pipeline.path"), "cfg/pipeline.json\n");
  spawnSync("git", ["add", "release-pipeline.path"], { cwd: root });
  assert.equal(configPath(root), join(root, "cfg/pipeline.json"));
  assert.equal(loadConfig(root).schema_version, 1);
});

test("uncommitted path override fails", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-uncommitted-"));
  writeFileSync(join(root, "release-pipeline.path"), "cfg/pipeline.json\n");
  assert.throws(() => configPath(root), /committed/);
});

test("validateRaw reports unknown", () => {
  assert.match(validateRaw({ mystery: 1 }).join(" "), /unknown/);
});

test("applyDefaults fills empty object", () => {
  assert.equal(applyDefaults({}).gate.flag_key, "GATE_BYPASS");
});
