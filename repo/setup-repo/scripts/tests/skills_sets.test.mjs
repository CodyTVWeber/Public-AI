import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { findSkills, sourceDir } from "../lib/setuplib/skills_sets.mjs";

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

test("findSkills keeps a top-level skill and a skill nested inside a skill", () => {
  const root = pack();
  try {
    mkdirSync(join(root, "repo", "setup-repo"), { recursive: true });
    writeSkill(join(root, "start-here"));
    writeSkill(join(root, "development", "intake"));
    writeSkill(join(root, "development", "intake", "intake-bugs"));
    const found = findSkills(root);
    assert.equal(found.get("start-here"), join(root, "start-here"));
    assert.equal(found.get("intake-bugs"), join(root, "development", "intake", "intake-bugs"));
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
    assert.equal(sourceDir(root), realpathSync(root));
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