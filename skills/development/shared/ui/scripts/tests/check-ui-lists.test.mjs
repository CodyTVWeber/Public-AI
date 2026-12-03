import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "check-ui-lists.mjs");
const BRAND = { name: "product", source: "docs/brand.md", fidelity: "exact", notes: "", tokens: { color: { accent: "#123456" } } };
const SYSTEM = { name: "html-css", source: "plain HTML and CSS", fidelity: "reference", notes: "", package: "", docs: "" };

function repo(files) {
  const root = mkdtempSync(path.join(tmpdir(), "ui-lists-"));
  mkdirSync(path.join(root, ".ai", "ui"), { recursive: true });
  for (const [rel, body] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    writeFileSync(path.join(root, rel), typeof body === "string" ? body : JSON.stringify(body));
  }
  return root;
}

function run(args) {
  const out = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { code: out.status, json: out.stdout.trim().startsWith("{") ? JSON.parse(out.stdout) : null };
}

const check = (files) => run(["--root", repo(files)]);
const lists = (brand, system) => ({ ".ai/ui/branding.json": brand, ".ai/ui/design-systems.json": system });

test("valid lists pass", () => {
  const { code, json } = check(lists([BRAND], [{ ...SYSTEM, components: { button: "Button" } }]));
  assert.equal(code, 0);
  assert.deepEqual(json.files, { branding: { status: "valid", entries: 1 }, "design-systems": { status: "valid", entries: 1 } });
});

test("absent lists pass as absent", () => {
  const { code, json } = check({});
  assert.equal(code, 0);
  assert.equal(json.files.branding.status, "absent");
});

test("empty array fails", () => {
  const { code, json } = check(lists([], [SYSTEM]));
  assert.equal(code, 1);
  assert.match(json.errors[0], /non-empty array/);
});

test("invalid JSON fails", () => {
  assert.equal(check(lists("{", [SYSTEM])).code, 1);
});

test("duplicate names fail", () => {
  const { json } = check(lists([BRAND, BRAND], [SYSTEM]));
  assert.match(json.errors.join("\n"), /duplicate name "product"/);
});

test("fidelity outside the enum fails", () => {
  const { json } = check(lists([{ ...BRAND, fidelity: "close" }], [SYSTEM]));
  assert.match(json.errors.join("\n"), /fidelity must be one of exact\|partial\|reference/);
});

test("missing required fields fail", () => {
  const { json } = check(lists([BRAND], [{ name: "x", source: "y", fidelity: "partial" }]));
  assert.deepEqual(json.errors, ["design-systems[0]: notes must be a string", "design-systems[0]: package must be a string",
    "design-systems[0]: docs must be a string"]);
});

test("tokens path must exist inside the repo", () => {
  assert.equal(check({ ...lists([{ ...BRAND, tokens: "tokens/brand.json" }], [SYSTEM]), "tokens/brand.json": {} }).code, 0);
  assert.match(check(lists([{ ...BRAND, tokens: "tokens/none.json" }], [SYSTEM])).json.errors[0], /not found/);
  assert.match(check(lists([{ ...BRAND, tokens: "../outside.json" }], [SYSTEM])).json.errors[0], /repo-relative/);
});

test("unknown inline tokens key fails", () => {
  const { json } = check(lists([{ ...BRAND, tokens: { shade: "x" } }], [SYSTEM]));
  assert.match(json.errors[0], /unknown tokens key shade/);
});

test("components must be a map of strings", () => {
  const { json } = check(lists([BRAND], [{ ...SYSTEM, components: ["Button"] }]));
  assert.match(json.errors[0], /components must be a map of strings/);
});

test("usage, help, and missing root exit codes", () => {
  assert.equal(run(["--bogus"]).code, 2);
  assert.equal(run(["--help"]).code, 0);
  assert.equal(run(["--root", path.join(tmpdir(), "ui-lists-missing-root")]).code, 3);
});
