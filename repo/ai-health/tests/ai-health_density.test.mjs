import { test } from "node:test";
import assert from "node:assert/strict";
import { scoreDensity } from "../ai-health_density.mjs";

test("C-8 scoreDensity flags filler and long code blocks", () => {
  const text = `Please note this filler.\n\n\`\`\`\n${"x\n".repeat(20)}\`\`\`\n`;
  const row = scoreDensity("demo.md", text);
  assert.equal(row.findings.some((item) => item.kind === "filler"), true);
  assert.equal(row.findings.some((item) => item.kind === "code-block"), true);
});

test("C-8 scoreDensity flags deep nesting", () => {
  const text = "- a\n  - b\n    - c\n      - d\n        - e\n";
  const row = scoreDensity("demo.md", text);
  assert.equal(row.findings.some((item) => item.kind === "nesting"), true);
});
