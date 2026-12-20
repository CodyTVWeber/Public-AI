import { test } from "node:test";
import assert from "node:assert/strict";
import { eagerReport } from "../ai-health_eager.mjs";
import { gitRoot, readText } from "../ai-health_fs.mjs";

test("C-9 eagerReport returns current numbers and leaves the budget file", () => {
  const root = gitRoot();
  const before = readText(`${root}/shared/eager-budget.json`);
  const report = eagerReport({ root, home: "" });
  assert.equal(report.advisory, true);
  assert.equal(typeof report.budget.agentsMd, "number");
  assert.equal(readText(`${root}/shared/eager-budget.json`), before);
});
