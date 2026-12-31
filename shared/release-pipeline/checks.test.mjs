import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";

const cli = join(dirname(fileURLToPath(import.meta.url)), "release-pipeline.sh");

test("cli checks runs configured commands", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-checks-"));
  writeFileSync(join(root, "release-pipeline.json"), JSON.stringify({
    checks: [{ name: "ok", run: "true", required: true }],
  }));
  const ran = spawnSync("bash", [cli, "checks"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /pass ok/);
});

test("cli lint-shell fails a bad script", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-lint-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  writeFileSync(join(root, "bad.sh"), "if then\n");
  const ran = spawnSync("bash", [cli, "lint-shell", "bad.sh"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 1);
});

test("cli import-cycles accepts an empty tree", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-cycles-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  const ran = spawnSync("bash", [cli, "import-cycles", "--root", root], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
});

test("cli complexity accepts an empty tree", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-complexity-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}\n");
  const ran = spawnSync("bash", [cli, "complexity", "--root", root, "--churn", "0"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
});

test("cli architecture accepts an empty tree", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-arch-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  const ran = spawnSync("bash", [cli, "architecture", "--root", root, "--advisory"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
});

test("cli stability accepts an empty tree", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-stability-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  const ran = spawnSync("bash", [cli, "stability", "--root", root, "--unit", "file"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
});

test("cli release-age accepts help", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-age-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  const ran = spawnSync("bash", [cli, "release-age", "--help"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /check-release-age/);
});

test("cli npm-audit accepts help", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-cli-audit-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}" + "\n");
  const ran = spawnSync("bash", [cli, "npm-audit", "--help"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /check-npm-audit/);
});
