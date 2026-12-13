import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EXAMPLES, readJson, run, tempDir } from "./support.mjs";

const VARIABLES = join(EXAMPLES, "variables.json");
const TEMPLATE = join(EXAMPLES, "template.md");
const ZIP_MAGIC = "PK";

const build = (out, ...extra) => run("generate", "--variables", VARIABLES, "--template", TEMPLATE, "--out", out, "--name", "doc", ...extra);

test("builds from variables and reproduces the same manifest", () => {
  const out = tempDir();
  assert.equal(build(out).code, 0);
  const md = readFileSync(join(out, "doc.md"), "utf8");
  assert.ok(!md.includes("{{"));
  assert.match(md, /Example Vendor LLC/);
  const first = readJson(join(out, "manifest.json"));
  build(out);
  assert.deepEqual(readJson(join(out, "manifest.json")), first);
});

test("rejects unresolved placeholders and writes nothing", () => {
  const out = tempDir();
  const template = join(out, "bad-template.md");
  writeFileSync(template, "Hello {{missing.var}}");
  const result = run("generate", "--variables", VARIABLES, "--template", template, "--out", join(out, "x"));
  assert.equal(result.code, 1);
  assert.match(result.stderr, /unresolved placeholder \{\{missing\.var\}\}/);
  assert.ok(!existsSync(join(out, "x")));
});

test("builds a docx archive by code and reports pdf as skipped without pandoc", () => {
  const out = tempDir();
  assert.equal(build(out, "--formats", "md,docx,pdf").code, 0);
  const docx = readFileSync(join(out, "doc.docx"));
  assert.equal(docx.subarray(0, 2).toString(), ZIP_MAGIC);
  assert.ok(docx.includes("word/document.xml"));
  const { outputs, skipped } = readJson(join(out, "manifest.json"));
  assert.ok("doc.docx" in outputs);
  assert.ok("doc.pdf" in outputs || "pdf" in skipped);
});

test("unknown format is a usage error and strict-unused fails on unused variables", () => {
  const out = tempDir();
  assert.equal(build(out, "--formats", "rtf").code, 2);
  const vars = join(out, "vars.json");
  writeFileSync(vars, JSON.stringify({ vars: { used: "a", spare: "b" } }));
  const template = join(out, "t.md");
  writeFileSync(template, "{{used}}");
  const args = ["--variables", vars, "--template", template, "--out", join(out, "o")];
  assert.equal(run("generate", ...args).code, 0);
  assert.equal(run("generate", ...args, "--strict-unused").code, 1);
});
