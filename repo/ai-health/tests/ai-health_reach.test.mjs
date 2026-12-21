import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkReach, walkReach } from "../ai-health_reach.mjs";
import { writePack } from "./ai-health_fixture.mjs";

test("C-4 walkReach follows catalog start-here and skill links", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-reach-"));
  try {
    writePack(root);
    const reached = walkReach(root);
    assert.equal(reached.has("demo/SKILL.md"), true);
    assert.equal(reached.has("start-here/SKILL.md"), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-4 SKILL.md symlink reaches sibling bodies", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-sib-"));
  try {
    writePack(root);
    const reached = walkReach(root);
    assert.equal(reached.has("demo/demo_body.md"), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("C-4 checkReach reports no unreachable skills on the fixture", () => {
  const root = mkdtempSync(join(tmpdir(), "ai-health-unreach-"));
  try {
    writePack(root);
    assert.deepEqual(checkReach(root).unreachable, []);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
