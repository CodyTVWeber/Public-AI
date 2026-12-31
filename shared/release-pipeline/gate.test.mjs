import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";

const cli = join(dirname(fileURLToPath(import.meta.url)), "release-pipeline.sh");
const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

test("cli gate exits 0 when gated", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-gate-cli-"));
  writeFileSync(join(root, "release-pipeline.json"), "{}\n");
  mkdirSync(join(root, "release"), { recursive: true });
  writeFileSync(join(root, "release/pipeline.conf"), "GATE_BYPASS=off\n");
  spawnSync("git", ["init", "-q", "-b", "main"], { cwd: root });
  spawnSync("git", ["config", "user.name", "dev"], { cwd: root });
  spawnSync("git", ["config", "user.email", "t@t"], { cwd: root });
  writeFileSync(join(root, "app.txt"), "one\n");
  spawnSync("git", ["add", "app.txt"], { cwd: root });
  spawnSync("git", ["commit", "-qm", "one"], { cwd: root });
  const ran = spawnSync("bash", [cli, "gate"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_PIPELINE_ROOT: root },
  });
  assert.equal(ran.status, 0, ran.stderr);
  assert.match(ran.stdout, /decision=gated/);
});

test("no workflow sets the bypass flag", () => {
  const ran = spawnSync("bash", ["-lc", "grep -R GATE_BYPASS .github .forgejo 2>/dev/null || true"], {
    encoding: "utf8",
    cwd: repo,
  });
  assert.equal(ran.stdout.trim(), "");
});
