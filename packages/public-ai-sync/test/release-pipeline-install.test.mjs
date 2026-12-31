import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { CORE_PATHS } from "../lib/vendors.mjs";
import { TOOLS } from "../lib/tools.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BIN = join(ROOT, "packages", "public-ai-sync", "bin", "sync.mjs");
const PIPELINE = "shared/release-pipeline/release-pipeline.sh";

test("shared is in the sync core path list", () => {
  assert.equal(CORE_PATHS.includes("shared"), true);
});

test("release-pipeline is a sync tool", () => {
  assert.equal(TOOLS["release-pipeline"], PIPELINE);
});

test("local mirror at a tag installs the pipeline", () => {
  const job = seedMirror();
  try {
    const result = runSync(job.consumer, job.mirror, job.tag);
    assert.equal(result.status, 0, result.stderr);
    const installed = join(job.consumer, ".public-ai", PIPELINE);
    assert.equal(readFileSync(installed, "utf8").includes("release-pipeline"), true);
    assert.equal(readFileSync(join(job.consumer, ".public-ai", "SYNC_COMMIT"), "utf8").trim(), job.commit);
  } finally {
    rmSync(job.root, { recursive: true, force: true });
  }
});

test("bare commit id as ref fails with a clear message", () => {
  const job = seedMirror();
  try {
    const result = runSync(job.consumer, job.mirror, job.commit);
    assert.equal(result.status, 1);
    assert.match(result.stderr, /bare commit id/);
  } finally {
    rmSync(job.root, { recursive: true, force: true });
  }
});

function seedMirror() {
  const root = mkdtempSync(join(tmpdir(), "rp-sync-"));
  const mirror = join(root, "mirror");
  const consumer = join(root, "consumer");
  mkdirSync(join(mirror, "shared", "release-pipeline"), { recursive: true });
  mkdirSync(consumer, { recursive: true });
  writeFileSync(join(mirror, PIPELINE), "#!/usr/bin/env bash\necho release-pipeline\n");
  writeFileSync(join(consumer, "package.json"), JSON.stringify({ name: "demo-app" }));
  git(mirror, ["init", "-b", "main"]);
  git(mirror, ["add", "."]);
  git(mirror, ["commit", "-m", "init"]);
  git(mirror, ["tag", "release-pin"]);
  const commit = gitOut(mirror, ["rev-parse", "HEAD"]);
  return { root, mirror, consumer, tag: "release-pin", commit };
}

function runSync(consumer, mirror, ref) {
  return spawnSync(process.execPath, [BIN], {
    encoding: "utf8",
    env: {
      ...process.env,
      PUBLIC_AI_SYNC_SKIP: "",
      PUBLIC_AI_SYNC_ROOT: consumer,
      PUBLIC_AI_SYNC_SOURCE: mirror,
      PUBLIC_AI_SYNC_TARGET: ".public-ai",
      PUBLIC_AI_SYNC_PATHS: "shared",
      PUBLIC_AI_SYNC_REF: ref,
      PUBLIC_AI_SYNC_SKIP_HOOKS: "1",
    },
  });
}

function git(dir, args) {
  const result = spawnSync("git", args, {
    cwd: dir,
    encoding: "utf8",
    env: { ...process.env, GIT_AUTHOR_NAME: "t", GIT_AUTHOR_EMAIL: "t@t", GIT_COMMITTER_NAME: "t", GIT_COMMITTER_EMAIL: "t@t" },
  });
  assert.equal(result.status, 0, result.stderr);
}

function gitOut(dir, args) {
  const result = spawnSync("git", args, { cwd: dir, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr);
  return result.stdout.trim();
}
