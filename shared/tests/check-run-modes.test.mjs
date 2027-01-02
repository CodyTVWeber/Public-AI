import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const SHELL = join(ROOT, "shared", "check-run-modes.sh");
const PRESETS = ["preview", "preview-mock", "dev", "dev-mock", "debug", "debug-mock", "chaos"];
const ACTIONS = ["stop", "status", "logs", "reset", "journeys"];

test("app repo with engine presets actions and README passes", () => {
  const dir = makeRepo("app-ok");
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("app repo missing a preset fails", () => {
  const dir = makeRepo("app-missing-preset");
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /dev-mock/);
});

test("library repo is exempt", () => {
  const dir = makeRepo("library");
  const out = runCheck(dir);
  assert.equal(out.status, 0, out.stdout + out.stderr);
});

test("app repo README missing boot and verify section fails", () => {
  const dir = makeRepo("app-bad-readme");
  const out = runCheck(dir);
  assert.equal(out.status, 1, out.stdout + out.stderr);
  assert.match(out.stdout + out.stderr, /README|readme|boot|verify/i);
});

test("help exits 0", () => {
  const out = spawnSync(SHELL, ["--help"], { encoding: "utf8" });
  assert.equal(out.status, 0);
  assert.match(out.stdout, /Usage:/);
});

test("usage on bad flag", () => {
  const dir = makeRepo("library");
  const out = runCheck(dir, "--bogus");
  assert.equal(out.status, 2);
});

function makeRepo(kind) {
  const dir = mkdtempSync(join(tmpdir(), `run-modes-${kind}-`));
  gitInit(dir);
  if (kind === "app-ok") fillAppOk(dir);
  else if (kind === "app-missing-preset") fillAppMissingPreset(dir);
  else if (kind === "app-bad-readme") fillAppBadReadme(dir);
  else fillLibrary(dir);
  spawnSync("git", ["add", "--", "."], { cwd: dir });
  return dir;
}

function fillAppMissingPreset(dir) {
  fillAppOk(dir);
  spawnSync("rm", ["-f", join(dir, "run", "dev-mock")], { encoding: "utf8" });
}

function fillAppOk(dir) {
  put(join(dir, "package.json"), appPackage());
  put(join(dir, "README.md"), humanReadme());
  seedRunTree(dir);
}

function fillAppBadReadme(dir) {
  put(join(dir, "package.json"), appPackage());
  put(join(dir, "README.md"), "# Sample App\n\nInstall deps and guess the rest.\n");
  seedRunTree(dir);
}

function fillLibrary(dir) {
  put(join(dir, "package.json"), libraryPackage());
  put(join(dir, "index.js"), "export const n = 1;\n");
  put(join(dir, "README.md"), "# Library\n");
}

function seedRunTree(dir) {
  putExec(join(dir, "run/run.sh"), "#!/usr/bin/env bash\nexit 0\n");
  for (const name of [...PRESETS, ...ACTIONS]) {
    putExec(join(dir, "run", name), "#!/usr/bin/env bash\nexec \"$(dirname \"$0\")/run.sh\" \"$@\"\n");
  }
}

function putExec(full, body) {
  put(full, body);
  chmodSync(full, 0o755);
}

function put(full, body) {
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, body);
}

function humanReadme() {
  return [
    "# Sample App",
    "",
    "## Run locally",
    "",
    "### Prerequisites",
    "",
    "- Node and a package manager",
    "",
    "### Boot",
    "",
    "- Quick check: `run/dev-mock`",
    "- Release-like local build: `run/preview`",
    "",
    "### Confirm it works",
    "",
    "Open the printed URL. Look for the home screen and a healthy status.",
    "",
    "### Make a simple change",
    "",
    "Edit a visible label, reload, and see the change.",
    "",
    "### Stop and reset",
    "",
    "`run/stop` stops the stack. `run/reset` wipes local data and reseeds.",
    "",
  ].join("\n");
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

function runCheck(dir, ...args) {
  return spawnSync(SHELL, args, { cwd: dir, encoding: "utf8" });
}
