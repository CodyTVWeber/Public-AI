import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { overwriteReleaseVersion } from "../../set-release-version.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BUMP = join(ROOT, "packages", "public-ai-sync", "scripts", "bump.mjs");

test("bump dry-run prints the next shared version", () => {
  const out = join(tempDir(), "github-output");
  writeFileSync(out, "");
  const result = spawnSync(process.execPath, [BUMP, "--dry-run"], {
    encoding: "utf8",
    env: { ...process.env, GITHUB_OUTPUT: out },
    cwd: ROOT,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /next version \d+\.\d+\.\d+/);
  assert.match(readFileSync(out, "utf8"), /^version=\d+\.\d+\.\d+$/m);
});

test("bump skips quietly when pack paths are unchanged", () => {
  const fixture = seedBumpRepo({ packAfterTag: false });
  try {
    const out = join(fixture.work, "github-output");
    writeFileSync(out, "");
    const result = runBump(fixture.work, out);
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /skip/);
    assert.match(readFileSync(out, "utf8"), /^skipped=true$/m);
    assert.equal(git(fixture.work, ["tag", "--list", "v*"]), "v1.0.0");
    assert.equal(git(fixture.origin, ["tag", "--list", "v*"]), "v1.0.0");
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

test("bump tags when a pack path changed since the last tag", () => {
  const fixture = seedBumpRepo({ packAfterTag: true });
  try {
    const out = join(fixture.work, "github-output");
    writeFileSync(out, "");
    const result = runBump(fixture.work, out);
    assert.equal(result.status, 0, result.stderr + result.stdout);
    assert.match(readFileSync(out, "utf8"), /^skipped=false$/m);
    assert.match(readFileSync(out, "utf8"), /^version=1\.0\.1$/m);
    assert.equal(git(fixture.origin, ["tag", "--list", "v1.0.1"]), "v1.0.1");
    const subject = git(fixture.origin, ["log", "-1", "--pretty=%s", "main"]);
    assert.equal(subject, "chore: bump public-ai-sync 1.0.1");
  } finally {
    rmSync(fixture.root, { recursive: true, force: true });
  }
});

test("bump script does not publish", () => {
  const src = readFileSync(BUMP, "utf8");
  assert.equal(src.includes("npm publish"), false);
});

function runBump(cwd, outputPath) {
  return spawnSync(process.execPath, [BUMP], {
    encoding: "utf8",
    cwd,
    env: { ...process.env, RELEASE_ROOT: cwd, GITHUB_OUTPUT: outputPath, GITHUB_ACTOR: "release" },
  });
}

function seedBumpRepo({ packAfterTag }) {
  const root = mkdtempSync(join(tmpdir(), "bump-"));
  const origin = join(root, "origin.git");
  const work = join(root, "work");
  mkdirSync(work);
  git(root, ["init", "--bare", origin]);
  git(work, ["init"]);
  git(work, ["config", "user.name", "release"]);
  git(work, ["config", "user.email", "release.example"]);
  copyManifests(work);
  overwriteReleaseVersion(work, "1.0.0");
  writeRel(work, "shared/rule.md", "one\n");
  commitAll(work, "feat: pack");
  git(work, ["tag", "v1.0.0"]);
  git(work, ["branch", "-M", "main"]);
  git(work, ["remote", "add", "origin", origin]);
  git(work, ["push", "-u", "origin", "main", "--tags"]);
  if (packAfterTag) {
    writeRel(work, "shared/rule.md", "two\n");
    commitAll(work, "feat: pack again");
    git(work, ["push", "origin", "main"]);
  }
  return { root, origin, work };
}

function copyManifests(root) {
  for (const rel of [
    "packages/public-ai-python/pyproject.toml",
    "packages/public-ai-sync/package.json",
    "packages/public-ai-cargo/Cargo.toml",
    "packages/public-ai-gem/public-ai-install.gemspec",
    "packages/public-ai-dotnet/PublicAiInstall.csproj",
    "packages/public-ai-dotnet/PublicAiInstall.nuspec",
    "packages/public-ai-maven/pom.xml",
  ]) {
    const dest = join(root, rel);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, readFileSync(join(ROOT, rel)));
  }
}

function writeRel(root, rel, body) {
  const path = join(root, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
}

function commitAll(root, message) {
  git(root, ["add", "-A"]);
  git(root, ["commit", "-m", message]);
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error((result.stderr || result.stdout || "git failed").trim());
  return result.stdout.trim();
}

function tempDir() {
  return mkdtempSync(join(tmpdir(), "bump-out-"));
}
