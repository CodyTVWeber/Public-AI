import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHELL = join(ROOT, "shared", "check-design-tokens.sh");

test("raw hex outside design-system paths fails", () => {
  const dir = makeApp();
  put(join(dir, "src", "page.css"), ".hero { color: #ff00aa; }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /#ff00aa|raw color/i);
});

test("raw rgb or hsl outside design-system paths fails", () => {
  const dir = makeApp();
  put(join(dir, "src", "page.css"), ".a { color: rgb(1, 2, 3); }\n.b { color: hsl(120 40% 50%); }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /rgb|hsl/i);
});

test("raw color inside design-system paths passes", () => {
  const dir = makeApp();
  put(join(dir, "src", "design-system", "tokens.css"), ":root { --color-accent: #112233; }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("token usage outside design-system paths passes", () => {
  const dir = makeApp();
  put(join(dir, "src", "page.css"), ".hero { color: var(--color-accent); background: var(--surface); }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("library repo is exempt", () => {
  const dir = makeLibrary();
  put(join(dir, "src", "page.css"), ".hero { color: #ff00aa; }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("inline style with tokens passes", () => {
  const dir = makeApp();
  put(join(dir, "src", "Page.tsx"), "export const Page = () => <div style={{ marginTop: 'var(--space-2)', color: 'var(--fg)' }}>Hi</div>;\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("inline style with raw color fails", () => {
  const dir = makeApp();
  put(join(dir, "src", "Page.tsx"), "export const Page = () => <div style={{ color: '#ff00aa' }}>Hi</div>;\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /#ff00aa|raw color/i);
});

test("configured design-system path allows colors", () => {
  const dir = makeApp();
  mkdirSync(join(dir, ".ai"), { recursive: true });
  put(join(dir, ".ai", "stack-paths.json"), JSON.stringify({
    designSystemPathGlobs: ["src/brand/**"],
  }, null, 2) + "\n");
  put(join(dir, "src", "brand", "palette.css"), ".ok { color: #abcdef; }\n");
  put(join(dir, "src", "page.css"), ".bad { color: #123456; }\n");
  stage(dir);
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /page\.css/);
  assert.doesNotMatch(out.stdout + out.stderr, /palette\.css/);
});

test("help exits 0", () => {
  const out = spawnSync(SHELL, ["--help"], { encoding: "utf8" });
  assert.equal(out.status, 0);
  assert.match(out.stdout, /Usage:/);
});

test("usage on bad flag", () => {
  const dir = makeLibrary();
  const out = runCheck(dir, "--bogus");
  assert.equal(out.status, 2);
});

function makeApp() {
  const dir = mkdtempSync(join(tmpdir(), "design-tokens-app-"));
  gitInit(dir);
  put(join(dir, "package.json"), appPackage());
  return dir;
}

function makeLibrary() {
  const dir = mkdtempSync(join(tmpdir(), "design-tokens-lib-"));
  gitInit(dir);
  put(join(dir, "package.json"), libraryPackage());
  put(join(dir, "index.js"), "export const n = 1;\n");
  return dir;
}

function appPackage() {
  return JSON.stringify({
    name: "sample-app",
    private: true,
    description: "express and react sample app",
  }, null, 2) + "\n";
}

function libraryPackage() {
  return JSON.stringify({
    name: "sample-lib",
    type: "module",
    main: "index.js",
    exports: { ".": "./index.js" },
  }, null, 2) + "\n";
}

function gitInit(dir) {
  const run = (args) => spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  run(["init", "-q"]);
  run(["config", "user.name", "tester"]);
  run(["config", "user.email", "tester@example.com"]);
  run(["config", "commit.gpgsign", "false"]);
}

function put(full, body) {
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, body);
}

function stage(dir) {
  spawnSync("git", ["add", "--", "."], { cwd: dir });
}

function runCheck(dir, ...args) {
  return spawnSync(SHELL, args, { cwd: dir, encoding: "utf8" });
}
