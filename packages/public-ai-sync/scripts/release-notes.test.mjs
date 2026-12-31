import { test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  formatReleaseNotes,
  groupPulls,
  pullsFromSubjects,
} from "./release-notes.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const NOTES = join(ROOT, "packages", "public-ai-sync", "scripts", "release-notes.mjs");

test("pullsFromSubjects reads squash and merge titles", () => {
  const pulls = pullsFromSubjects([
    "feat: daily release (#12)",
    "Merge pull request #13 from owner/fix-branch",
    "fix: skip empty day (#14)",
    "chore: bump public-ai-sync 1.0.1",
  ]);
  assert.deepEqual(
    pulls.map((row) => row.number),
    [12, 13, 14],
  );
  assert.equal(pulls[0].title, "feat: daily release");
  assert.equal(pulls[1].title, "Merge pull request #13 from owner/fix-branch");
});

test("groupPulls buckets conventional prefixes", () => {
  const grouped = groupPulls([
    { number: 1, title: "feat: one" },
    { number: 2, title: "fix: two" },
    { number: 3, title: "refactor: three" },
    { number: 4, title: "docs: four" },
    { number: 5, title: "chore: five" },
    { number: 6, title: "Merge pull request #6 from owner/x" },
  ]);
  assert.deepEqual(grouped.feat.map((row) => row.number), [1]);
  assert.deepEqual(grouped.fix.map((row) => row.number), [2]);
  assert.deepEqual(grouped.refactor.map((row) => row.number), [3]);
  assert.deepEqual(grouped.docs.map((row) => row.number), [4]);
  assert.deepEqual(grouped.chore.map((row) => row.number), [5, 6]);
});

test("formatReleaseNotes lists groups and registry links", () => {
  const body = formatReleaseNotes({
    version: "1.0.2",
    grouped: groupPulls([
      { number: 8, title: "feat: notes" },
      { number: 9, title: "fix: gate" },
    ]),
  });
  assert.match(body, /## feat/);
  assert.match(body, /#8 notes/);
  assert.match(body, /## fix/);
  assert.match(body, /#9 gate/);
  assert.match(body, /npmjs\.com\/package\/public-ai-sync/);
  assert.match(body, /pypi\.org\/project\/public-ai-python/);
  assert.match(body, /crates\.io\/crates\/public-ai-install/);
  assert.match(body, /rubygems\.org\/gems\/public-ai-install/);
  assert.match(body, /nuget\.org\/packages\/PublicAiInstall/);
  assert.match(body, /central\.sonatype\.com/);
  assert.equal(body.includes("## refactor"), false);
});

test("release-notes CLI writes grouped notes", () => {
  const dir = mkdtempSync(join(tmpdir(), "notes-"));
  try {
    const subjects = join(dir, "subjects.txt");
    const dest = join(dir, "notes.md");
    writeFileSync(subjects, "feat: daily release (#21)\nfix: skip (#22)\n");
    const result = spawnSync(process.execPath, [NOTES, "--print", "--subjects", subjects, "--out", dest], {
      encoding: "utf8",
      env: { ...process.env, RELEASE_VERSION: "1.0.3" },
    });
    assert.equal(result.status, 0, result.stderr);
    const body = readFileSync(dest, "utf8");
    assert.match(body, /## feat/);
    assert.match(body, /#21 daily release/);
    assert.match(body, /## fix/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("release-notes CLI reads git subjects between tags", () => {
  const root = seedNotesRepo();
  try {
    const result = spawnSync(process.execPath, [NOTES, "--print"], {
      encoding: "utf8",
      env: { ...process.env, RELEASE_ROOT: root, RELEASE_VERSION: "1.0.1" },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /#31 daily notes/);
    assert.equal(result.stdout.includes("#30 earlier"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("release-notes CLI creates a GitHub Release", () => {
  const root = seedNotesRepo();
  const bin = mkdtempSync(join(tmpdir(), "gh-bin-"));
  try {
    writeGhStub(bin, { viewStatus: 1 });
    const result = spawnSync(process.execPath, [NOTES], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        RELEASE_ROOT: root,
        RELEASE_VERSION: "1.0.1",
      },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /created v1.0.1/);
    assert.match(readFileSync(join(root, ".git", "release-notes.md"), "utf8"), /#31 daily notes/);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

test("release-notes CLI skips an existing GitHub Release", () => {
  const root = seedNotesRepo();
  const bin = mkdtempSync(join(tmpdir(), "gh-bin-"));
  try {
    writeGhStub(bin, { viewStatus: 0 });
    const result = spawnSync(process.execPath, [NOTES], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        RELEASE_ROOT: root,
        RELEASE_VERSION: "1.0.1",
      },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /already exists/);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

test("release-notes CLI fails without a version", () => {
  const result = spawnSync(process.execPath, [NOTES, "--print"], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_VERSION: "" },
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing version/);
});

test("release-notes CLI prints without an out file", () => {
  const result = spawnSync(process.execPath, [NOTES, "--print", "--subjects", NOTES], {
    encoding: "utf8",
    env: { ...process.env, RELEASE_VERSION: "1.0.4" },
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /Release 1.0.4/);
});

test("release-notes CLI uses the sole tag when no previous tag exists", () => {
  const root = mkdtempSync(join(tmpdir(), "notes-first-"));
  try {
    git(root, ["init"]);
    git(root, ["config", "user.name", "release"]);
    git(root, ["config", "user.email", "release.example"]);
    writeFileSync(join(root, "README.md"), "one\n");
    git(root, ["add", "-A"]);
    git(root, ["commit", "-m", "feat: first (#40)"]);
    git(root, ["tag", "v1.0.0"]);
    const result = spawnSync(process.execPath, [NOTES, "--print"], {
      encoding: "utf8",
      env: { ...process.env, RELEASE_ROOT: root, RELEASE_VERSION: "1.0.0" },
    });
    assert.equal(result.status, 0, result.stderr);
    assert.match(result.stdout, /#40 first/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("release-notes CLI fails when gh create fails", () => {
  const root = seedNotesRepo();
  const bin = mkdtempSync(join(tmpdir(), "gh-bin-"));
  try {
    writeGhStub(bin, { viewStatus: 1, createStatus: 1 });
    const result = spawnSync(process.execPath, [NOTES], {
      encoding: "utf8",
      env: {
        ...process.env,
        PATH: `${bin}:${process.env.PATH}`,
        RELEASE_ROOT: root,
        RELEASE_VERSION: "1.0.1",
      },
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, /gh failed|release-notes/);
  } finally {
    rmSync(root, { recursive: true, force: true });
    rmSync(bin, { recursive: true, force: true });
  }
});

function seedNotesRepo() {
  const root = mkdtempSync(join(tmpdir(), "notes-git-"));
  git(root, ["init"]);
  git(root, ["config", "user.name", "release"]);
  git(root, ["config", "user.email", "release.example"]);
  writeFileSync(join(root, "README.md"), "one\n");
  git(root, ["add", "-A"]);
  git(root, ["commit", "-m", "feat: earlier (#30)"]);
  git(root, ["tag", "v1.0.0"]);
  writeFileSync(join(root, "README.md"), "two\n");
  git(root, ["add", "-A"]);
  git(root, ["commit", "-m", "feat: daily notes (#31)"]);
  git(root, ["tag", "v1.0.1"]);
  return root;
}

function writeGhStub(bin, { viewStatus, createStatus = 0 }) {
  mkdirSync(bin, { recursive: true });
  const path = join(bin, "gh");
  writeFileSync(
    path,
    `#!/usr/bin/env bash\nif [ "$1" = release ] && [ "$2" = view ]; then exit ${viewStatus}; fi\nif [ "$1" = release ] && [ "$2" = create ]; then exit ${createStatus}; fi\nexit 1\n`,
  );
  chmodSync(path, 0o755);
}

function git(root, args) {
  const result = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  if (result.status !== 0) throw new Error(result.stderr || result.stdout || "git failed");
  return result.stdout.trim();
}
