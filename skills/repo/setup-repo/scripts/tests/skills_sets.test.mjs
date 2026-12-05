import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSkills, sourceDir } from "../lib/setuplib/skills_sets.mjs";

test("findSkills resolves skills under skills/", () => {
  const root = pack();
  try {
    writeSkill(join(root, "skills", "life", "weekend-list"));
    assert.equal(findSkills(root).get("weekend-list"), join(root, "skills", "life", "weekend-list"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("findSkills resolves skills at the domain root", () => {
  const root = pack();
  try {
    mkdirSync(join(root, "repo", "setup-repo"), { recursive: true });
    writeSkill(join(root, "life", "weekend-list"));
    assert.equal(findSkills(root).get("weekend-list"), join(root, "life", "weekend-list"));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("findSkills ignores test-consumer", () => {
  const root = pack();
  try {
    mkdirSync(join(root, "repo", "setup-repo"), { recursive: true });
    writeSkill(join(root, "test-consumer", "ai-source", "skills", "demo"));
    assert.equal(findSkills(root).has("demo"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("sourceDir accepts setup-repo at domain root", () => {
  const root = pack();
  try {
    mkdirSync(join(root, "repo", "setup-repo"), { recursive: true });
    assert.equal(sourceDir(root), root);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function pack() {
  return mkdtempSync(join(tmpdir(), "pai-skills-"));
}

function writeSkill(dir) {
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "SKILL.md"), "---\nname: " + dir.split("/").pop() + "\n---\n");
}