import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkWiring } from "../ai-health_wiring.mjs";
import { writePack } from "./ai-health_fixture.mjs";
import { validSkillFront, redirectsToAgents } from "../ai-health_frontmatter.mjs";

test("C-3 validSkillFront requires name and description", () => {
  assert.equal(validSkillFront("---\nname: demo\ndescription: Does work.\n---\n").ok, true);
  assert.equal(validSkillFront("# no front\n").ok, false);
});

test("C-3 redirectsToAgents accepts @AGENTS.md", () => {
  assert.equal(redirectsToAgents("@AGENTS.md\n"), true);
  assert.equal(redirectsToAgents("See AGENTS.md\n"), true);
});

test("C-3 checkWiring passes a wired fixture pack", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-wire-"));
  try {
    writePack(root);
    const report = checkWiring(root);
    assert.equal(report.hard.length, 0);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-3 checkWiring fails a dangling skill link", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-dangle-"));
  try {
    writePack(root);
    mkdirSync(join(root, ".agents", "skills", "ghost"), { recursive: true });
    writeFileSync(join(root, ".agents", "skills", "ghost", "README.md"), "no skill\n");
    const report = checkWiring(root);
    assert.equal(report.hard.some((row) => row.detail.includes("missing SKILL.md")), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-3 checkWiring reads .public-ai/.wired", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-wired-"));
  try {
    writePack(root);
    mkdirSync(join(root, ".public-ai"), { recursive: true });
    writeFileSync(join(root, ".public-ai", ".wired"), "missing-link\n");
    const report = checkWiring(root);
    assert.equal(report.hard.some((row) => row.detail === "wired path missing"), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
