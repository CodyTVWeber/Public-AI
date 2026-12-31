import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { filterAsks, answeredDefault } from "../bias-to-action_filter-asks.mjs";

const cli = join(dirname(fileURLToPath(import.meta.url)), "..", "bias-to-action_filter-asks.mjs");

test("drops a parenthetical that already holds the answer", () => {
  const text =
    "which contract option to sign (Option X already approved by the client on 2026-11-01, subject to scope)";
  assert.match(answeredDefault(text), /Option X already approved/);
  const out = filterAsks([text, "pick a deploy window"]);
  assert.deepEqual(out.open, ["pick a deploy window"]);
  assert.equal(out.answered.length, 1);
  assert.equal(out.answered[0].text, text);
});

test("keeps a plain open question", () => {
  assert.equal(answeredDefault("which color theme"), null);
  assert.deepEqual(filterAsks(["which color theme"]).open, ["which color theme"]);
  assert.deepEqual(filterAsks(["which color theme"]).answered, []);
});

test("honors an explicit default field or default: mark", () => {
  assert.equal(answeredDefault({ text: "billing plan", default: "pro" }), "pro");
  assert.equal(answeredDefault("deploy target default: staging"), "staging");
  const out = filterAsks([
    { text: "billing plan", default: "pro" },
    "deploy target default: staging",
    "who owns the page",
  ]);
  assert.deepEqual(out.open, ["who owns the page"]);
  assert.equal(out.answered.length, 2);
});

test("cli filters stdin JSON", () => {
  const input = JSON.stringify([
    "which contract option to sign (Option X already approved)",
    "open item with no answer",
  ]);
  const run = spawnSync(process.execPath, [cli], { input, encoding: "utf8" });
  assert.equal(run.status, 0, run.stderr);
  const out = JSON.parse(run.stdout);
  assert.deepEqual(out.open, ["open item with no answer"]);
  assert.equal(out.answered.length, 1);
});
