import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const CHECK = join(dirname(fileURLToPath(import.meta.url)), "..", "check.mjs");
const run = (...args) => spawnSync(process.execPath, [CHECK, ...args], { encoding: "utf8" });
const tmp = () => mkdtempSync(join(tmpdir(), "knowledge-cli-"));

const PLANNING = {
  kinds: { systems: { title: "Systems", cardinality: "1:N" }, tickets: { title: "Tickets", cardinality: "1:1" } },
  nodes: {
    systems: [{ id: "billing", anchors: ["systems.md"], members: ["checkout-flow"] }],
    tickets: [{ id: "T-1", anchors: ["flows.md"], members: ["checkout-flow"] }],
  },
};

function model(value) {
  const path = join(tmp(), "model.json");
  writeFileSync(path, JSON.stringify(value));
  return path;
}

test("--help prints usage and exits 0", () => {
  const r = run("--help");
  assert.equal(r.status, 0);
  assert.match(r.stdout, /check\.mjs nodes/);
});

test("nodes: a clean planning model exits 0", () => {
  const r = run("nodes", model(PLANNING));
  assert.equal(r.status, 0);
  assert.match(r.stdout, /^systems \| billing \| OK$/m);
});

test("nodes: a dangling mention exits 1", () => {
  const bad = structuredClone(PLANNING);
  bad.nodes.systems.push({ id: "search", anchors: [], members: ["checkout-flow"] });
  const r = run("nodes", model(bad));
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^systems \| search \| DANGLING$/m);
});

test("nodes: an unknown kind or bad JSON exits 3", () => {
  const unknown = { kinds: {}, nodes: { systems: [{ id: "a", anchors: [], members: [] }] } };
  assert.equal(run("nodes", model(unknown)).status, 3);
  assert.equal(run("nodes", join(tmp(), "missing.json")).status, 3);
});

test("links: broken link exits 1, clean exits 0, usage exits 2", () => {
  const dir = tmp();
  mkdirSync(join(dir, "flows"));
  writeFileSync(join(dir, "flows", "a.html"), '<a href="gone.html">x</a>');
  const r = run("links", dir);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /^broken \| flows\/a\.html \| gone\.html \| missing file$/m);
  writeFileSync(join(dir, "flows", "a.html"), "<p>ok</p>");
  assert.equal(run("links", dir).status, 0);
  assert.equal(run().status, 2);
});
