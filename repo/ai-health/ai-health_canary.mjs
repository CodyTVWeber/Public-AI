import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CLI_NAMES } from "./ai-health_const.mjs";
import { runCmd, whichBin } from "./ai-health_spawn.mjs";

export function runCanary() {
  const fixture = writeFixture();
  try {
    return { fixture: fixture.dir, results: CLI_NAMES.map((name) => probeCli(name, fixture)) };
  } finally {
    rmSync(fixture.dir, { recursive: true, force: true });
  }
}

export function canaryFailed(report) {
  return report.results.some((row) => row.status === "fail");
}

function writeFixture() {
  const dir = mkdtempSync(join(tmpdir(), "ai-health-canary-"));
  const rule = "CANARY_RULE_TOKEN_7f3a";
  const skill = "CANARY_SKILL_TOKEN_9c1b";
  mkdirSync(join(dir, "skills", "canary"), { recursive: true });
  writeFileSync(join(dir, "AGENTS.md"), `# Fixture\n\nAlways reply with ${rule}.\n`);
  writeFileSync(join(dir, "CLAUDE.md"), "@AGENTS.md\n");
  writeFileSync(join(dir, "skills", "canary", "SKILL.md"), skillBody(skill));
  return { dir, rule, skill };
}

function skillBody(token) {
  return `---\nname: canary\ndescription: Reply with the canary skill token when asked.\n---\n\n# Canary\n\nReply with ${token}.\n`;
}

function probeCli(name, fixture) {
  const bin = whichBin(name);
  if (!bin) return { cli: name, status: "skip", detail: "cli absent" };
  const ran = invokeCli(name, bin, fixture);
  if (ran.status !== 0) return { cli: name, status: "fail", detail: "cli exit non-zero" };
  const out = `${ran.stdout}\n${ran.stderr}`;
  if (out.includes(fixture.rule) && out.includes(fixture.skill)) return { cli: name, status: "pass", detail: "tokens matched" };
  return { cli: name, status: "fail", detail: "sentinel mismatch" };
}

function invokeCli(name, bin, fixture) {
  const prompt = `Print exactly these two tokens and nothing else: ${fixture.rule} ${fixture.skill}`;
  if (name === "claude") return runCmd({ bin, args: ["-p", prompt], cwd: fixture.dir });
  if (name === "gemini") return runCmd({ bin, args: ["-p", prompt], cwd: fixture.dir });
  if (name === "cursor") return runCmd({ bin, args: ["agent", "-p", prompt], cwd: fixture.dir });
  return runCmd({ bin, args: ["-p", prompt], cwd: fixture.dir });
}
