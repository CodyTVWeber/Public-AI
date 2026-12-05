import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, test } from "node:test";
import { spawnSync } from "node:child_process";
import { ConfigError, loadConfig } from "../cleancode/settings.mjs";

const scratch = mkdtempSync(path.join(tmpdir(), "cc-func-size-"));

function funcLimits(env, cwd = scratch) {
  const { limits } = loadConfig(env, cwd);
  return [limits.funcWarn, limits.funcError];
}

describe("loadConfig function-size limits", () => {
  test("no env and no .func-size → profile b 20/40", () => {
    assert.deepEqual(funcLimits({}), [20, 40]);
  });

  test("CC_FUNC_SIZE a → 40/80", () => {
    assert.deepEqual(funcLimits({ CC_FUNC_SIZE: "a" }), [40, 80]);
  });

  test("CC_FUNC_SIZE b → 20/40", () => {
    assert.deepEqual(funcLimits({ CC_FUNC_SIZE: "b" }), [20, 40]);
  });

  test("CC_FUNC_SIZE c → 50/100", () => {
    assert.deepEqual(funcLimits({ CC_FUNC_SIZE: "c" }), [50, 100]);
  });

  test("CC_FUNC_WARN overrides only the profile warn cap", () => {
    assert.deepEqual(funcLimits({ CC_FUNC_SIZE: "b", CC_FUNC_WARN: "12" }), [12, 40]);
  });

  test("unknown CC_FUNC_SIZE throws ConfigError", () => {
    assert.throws(() => loadConfig({ CC_FUNC_SIZE: "z" }, scratch), ConfigError);
  });

  test("env unset → repo .func-size picks the profile", () => {
    const repo = mkdtempSync(path.join(scratch, "repo-"));
    spawnSync("git", ["init", "-q"], { cwd: repo });
    writeFileSync(path.join(repo, ".func-size"), "size: c\n");
    assert.deepEqual(funcLimits({}, repo), [50, 100]);
  });
});
