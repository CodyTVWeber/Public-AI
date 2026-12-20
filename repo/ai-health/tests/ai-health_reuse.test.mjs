import { test } from "node:test";
import assert from "node:assert/strict";
import { reuseChecks, learnAdapterModule } from "../ai-health_reuse.mjs";
import { gitRoot } from "../ai-health_fs.mjs";

test("C-2 reuseChecks runs catalog and links on this pack", () => {
  const root = gitRoot();
  const reuse = reuseChecks({ root });
  assert.equal(reuse.catalog.status, 0);
  assert.equal(reuse.links.status, 0);
});

test("C-2 learnAdapterModule finds repo/learn adapters", () => {
  const root = gitRoot();
  assert.equal(learnAdapterModule(root).endsWith("repo/learn/scripts/adapters/load.mjs"), true);
});
