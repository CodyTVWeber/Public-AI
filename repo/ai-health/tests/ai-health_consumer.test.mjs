import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, symlinkSync, cpSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { checkWiring } from "../ai-health_wiring.mjs";
import { gitRoot } from "../ai-health_fs.mjs";

test("C-3 wiring passes a test-consumer shaped tree", () => {
  const pack = gitRoot();
  const root = mkdtempSync(join(tmpdir(), "ai-health-consumer-"));
  try {
    wireConsumer(pack, root);
    const report = checkWiring(root);
    assert.equal(report.hard.length, 0, JSON.stringify(report.hard));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function wireConsumer(pack, root) {
  const source = join(pack, "test-consumer", "ai-source");
  mkdirSync(join(root, ".public-ai"), { recursive: true });
  cpSync(source, join(root, ".public-ai"), { recursive: true });
  symlinkSync(".public-ai/AGENTS.md", join(root, "AGENTS.md"));
  symlinkSync(".public-ai/CLAUDE.md", join(root, "CLAUDE.md"));
  symlinkSync(".public-ai/GEMINI.md", join(root, "GEMINI.md"));
  mkdirSync(join(root, ".agents", "skills"), { recursive: true });
  symlinkSync("../../.public-ai/skills/demo", join(root, ".agents", "skills", "demo"));
  writeFileSync(join(root, ".public-ai", ".wired"), "AGENTS.md\nCLAUDE.md\nGEMINI.md\n.agents/skills/demo\n");
  assert.equal(readFileSync(join(root, ".public-ai", "skills", "demo", "SKILL.md"), "utf8").includes("name: demo"), true);
}
