import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const HERE = dirname(fileURLToPath(import.meta.url));
const HOSTS = ["github", "forgejo"];
const FILES = ["checks.yml", "promote.yml", "staging.yml", "gate.yml", "production-deploy.yml"];
const CLI = "bash .public-ai/shared/release-pipeline/release-pipeline.sh";

test("both CI templates pass a syntax check", () => {
  for (const host of HOSTS) {
    for (const name of FILES) {
      const text = read(host, name);
      assert.equal(syntaxOk(text), true, `${host}/${name}`);
    }
  }
});

test("templates call only committed commands", () => {
  for (const file of allFiles()) {
    for (const run of runs(file.text)) {
      assert.equal(allowedRun(run), true, `${file.path}: ${run}`);
    }
  }
});

test("no workflow sets the bypass flag", () => {
  for (const file of allFiles()) {
    assert.equal(file.text.includes("GATE_BYPASS"), false, file.path);
    assert.equal(/bypass\s*[:=]\s*on/i.test(file.text), false, file.path);
  }
});

test("production job uses the production label and gate deploy", () => {
  for (const host of HOSTS) {
    const text = read(host, "production-deploy.yml");
    assert.match(text, /runs-on: production-host/);
    assert.match(text, /needs\.gate\.outputs\.decision == 'deploy'/);
    assert.match(text, /production-deploy/);
  }
});

test("templates install with npm ci then pin-check", () => {
  for (const file of allFiles()) {
    assert.match(file.text, /run: npm ci/);
    assert.match(file.text, /pin-check/);
  }
});

function allFiles() {
  return HOSTS.flatMap((host) => FILES.map((name) => ({
    path: `${host}/${name}`,
    text: read(host, name),
  })));
}

function read(host, name) {
  return readFileSync(join(HERE, host, name), "utf8");
}

function syntaxOk(text) {
  if (text.includes("\t")) return false;
  if (!/^name: /m.test(text) || !/^on:/m.test(text) || !/^jobs:/m.test(text)) return false;
  return text.split("\n").every(lineOk);
}

function lineOk(line) {
  if (!line.trim()) return true;
  if (line.includes("#")) return false;
  return /^[ ]*(- )?[A-Za-z0-9_."'${}[\]|=<> -]+:( .*)?$/.test(line) || /^[ ]+- /.test(line);
}

function runs(text) {
  return text.split("\n")
    .map((line) => line.match(/^\s+- run: (.+)$/))
    .filter(Boolean)
    .map((match) => match[1]);
}

function allowedRun(run) {
  if (run === "npm ci") return true;
  return run.startsWith(`${CLI} `);
}

test("template folders hold the five workflow files", () => {
  for (const host of HOSTS) {
    assert.deepEqual(readdirSync(join(HERE, host)).sort(), [...FILES].sort());
  }
});
