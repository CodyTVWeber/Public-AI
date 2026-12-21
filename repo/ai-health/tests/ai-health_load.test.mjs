import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadProof } from "../ai-health_load.mjs";

test("C-5 loadProof marks shell-only reads weak", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-health-load-"));
  try {
    writeFileSync(join(dir, "session.jsonl"), `${JSON.stringify({ role: "assistant", text: "cat AGENTS.md" })}\n`);
    const report = await loadProof({ root: dir, logs: dir });
    assert.equal(report.advisory, true);
    assert.equal(report.weak >= 1, true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("C-18 loadProof reads optional read logs without a gate hook", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-health-reads-"));
  try {
    writeFileSync(join(dir, "reads.jsonl"), `${JSON.stringify({ path: "demo/SKILL.md", tool: "read" })}\n`);
    const report = await loadProof({ root: dir, logs: join(dir, "reads.jsonl") });
    assert.equal(report.files.some((row) => row.path === "demo/SKILL.md"), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("C-18 loadProof consumes a gate-style log when present", async () => {
  const dir = mkdtempSync(join(tmpdir(), "ai-health-gate-"));
  try {
    writeFileSync(join(dir, "reads.jsonl"), `${JSON.stringify({ path: "AGENTS.md", tool: "Read" })}\n`);
    const report = await loadProof({ root: dir, logs: "" });
    assert.equal(report.advisory, true);
    assert.equal(report.files.some((row) => row.path === "AGENTS.md"), true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
