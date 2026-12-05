import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  applyReleaseVersion,
  assertManifestVersion,
  isPlaceholder,
  overwriteReleaseVersion,
  parseReleaseVersion,
  versionFromEnv,
} from "../../set-release-version.mjs";
import {
  nextPatch,
  nextSharedVersion,
  versionsFromTagNames,
} from "../../release-version.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const BIN = join(ROOT, "packages", "set-release-version.mjs");
const TAG = "4.5.6";

test("parseReleaseVersion strips v and rejects other shapes", () => {
  assert.equal(parseReleaseVersion("v4.5.6"), TAG);
  assert.equal(parseReleaseVersion("4.5.6"), TAG);
  assert.throws(() => parseReleaseVersion("4.5"), /major.minor.patch/);
  assert.throws(() => parseReleaseVersion(""), /missing version/);
});

test("versionFromEnv prefers RELEASE_VERSION then tag ref", () => {
  assert.equal(versionFromEnv({ RELEASE_VERSION: "v4.5.6" }), TAG);
  assert.equal(versionFromEnv({ RELEASE_REF: "refs/tags/v4.5.6" }), TAG);
  assert.throws(() => versionFromEnv({ RELEASE_REF: "refs/heads/main" }), /v\* tag/);
});

test("assertManifestVersion allows placeholders and equal values", () => {
  assert.equal(isPlaceholder("0-local"), true);
  assertManifestVersion("npm", "0.0.0", TAG);
  assertManifestVersion("npm", TAG, TAG);
  assert.throws(
    () => assertManifestVersion("npm", "0.0.81", TAG),
    /does not match/,
  );
});

test("applyReleaseVersion writes every manifest", () => {
  const root = seedManifests();
  try {
    applyReleaseVersion(root, TAG);
    assert.equal(quotedVersion(join(root, "packages/public-ai-python/pyproject.toml")), TAG);
    assert.equal(jsonVersion(join(root, "packages/public-ai-sync/package.json")), TAG);
    assert.equal(quotedVersion(join(root, "packages/public-ai-cargo/Cargo.toml")), TAG);
    assert.match(read(join(root, "packages/public-ai-gem/public-ai-install.gemspec")), /s\.version = "4\.5\.6"/);
    assert.match(read(join(root, "packages/public-ai-dotnet/PublicAiInstall.csproj")), /<Version>4\.5\.6<\/Version>/);
    assert.match(read(join(root, "packages/public-ai-dotnet/PublicAiInstall.nuspec")), /<version>4\.5\.6<\/version>/);
    assert.match(
      read(join(root, "packages/public-ai-maven/pom.xml")),
      /<artifactId>public-ai-maven<\/artifactId>\s*<version>4\.5\.6<\/version>/,
    );
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("applyReleaseVersion fails a mismatched npm version", () => {
  const root = seedManifests();
  try {
    const pkgPath = join(root, "packages/public-ai-sync/package.json");
    const pkg = JSON.parse(read(pkgPath));
    pkg.version = "0.0.81";
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    assert.throws(() => applyReleaseVersion(root, TAG), /npm version 0\.0\.81/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("overwriteReleaseVersion writes a non-placeholder npm version", () => {
  const root = seedManifests();
  try {
    const pkgPath = join(root, "packages/public-ai-sync/package.json");
    const pkg = JSON.parse(read(pkgPath));
    pkg.version = "0.0.81";
    writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
    overwriteReleaseVersion(root, TAG);
    assert.equal(jsonVersion(pkgPath), TAG);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("nextSharedVersion ignores placeholders and takes the numeric max", () => {
  assert.equal(nextSharedVersion(["0", "0.0.0", "0-local", "0.0.85", "0.0.9"]), "0.0.86");
  assert.equal(nextPatch("0.0.85"), "0.0.86");
  assert.throws(() => nextSharedVersion(["0", "0-local"]), /no committed release version/);
});

test("versionsFromTagNames reads v and public-ai-sync-v prefixes", () => {
  assert.deepEqual(
    versionsFromTagNames(["v0.0.85", "public-ai-sync-v0.0.9", "other", "v1"]),
    ["0.0.85", "0.0.9"],
  );
});

test("CLI --print reads RELEASE_VERSION", () => {
  const result = spawnSync("node", [BIN, "--print"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_VERSION: "v4.5.6" },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout.trim(), TAG);
});

function seedManifests() {
  const root = mkdtempSync(join(tmpdir(), "set-release-"));
  copyRel(root, "packages/public-ai-python/pyproject.toml");
  copyRel(root, "packages/public-ai-sync/package.json");
  copyRel(root, "packages/public-ai-cargo/Cargo.toml");
  copyRel(root, "packages/public-ai-gem/public-ai-install.gemspec");
  copyRel(root, "packages/public-ai-dotnet/PublicAiInstall.csproj");
  copyRel(root, "packages/public-ai-dotnet/PublicAiInstall.nuspec");
  copyRel(root, "packages/public-ai-maven/pom.xml");
  const pkgPath = join(root, "packages/public-ai-sync/package.json");
  const pkg = JSON.parse(read(pkgPath));
  pkg.version = "0.0.0";
  writeFileSync(pkgPath, `${JSON.stringify(pkg, null, 2)}\n`);
  return root;
}

function copyRel(root, rel) {
  const dest = join(root, rel);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, readFileSync(join(ROOT, rel)));
}

function jsonVersion(path) {
  return JSON.parse(read(path)).version;
}

function quotedVersion(path) {
  return read(path).match(/^version\s*=\s*"([^"]+)"/m)[1];
}

function read(path) {
  return readFileSync(path, "utf8");
}
