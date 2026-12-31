import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { configCheck, formatCheck } from "./config-check.mjs";

const here = dirname(fileURLToPath(import.meta.url));

test("example file validates", () => {
  const text = readFileSync(join(here, "examples", "release-pipeline.json"), "utf8");
  const root = mkdtempSync(join(tmpdir(), "rp-example-"));
  writeFileSync(join(root, "release-pipeline.json"), text);
  const result = configCheck(root);
  assert.equal(result.ok, true);
  assert.match(formatCheck(result), /config ok/);
});

test("cli prints defaults applied", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}\n");
  const cli = join(here, "release-pipeline.sh");
  const run = spawnSync("bash", [cli, "config-check"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(run.status, 0, run.stderr);
  assert.match(run.stdout, /config ok/);
  assert.match(run.stdout, /default /);
});

test("cli fails unknown key", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-bad-"));
  writeFileSync(join(root, "release-pipeline.json"), '{"nope":true}\n');
  const cli = join(here, "release-pipeline.sh");
  const run = spawnSync("bash", [cli, "config-check"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(run.status, 1);
  assert.match(run.stderr, /unknown/);
});
