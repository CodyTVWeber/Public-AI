import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..", "..");
const scriptsDir = join(here);

const EXPECTED_SCRIPT_FILES = new Set([
  "config.mjs",
  "deployCheck.mjs",
  "githubActions.mjs",
  "healthCompare.mjs",
  "healthSample.mjs",
  "emit-failure.mjs",
  "openRevert.mjs",
  "report.mjs",
  "revertDecision.mjs",
  "run.mjs",
  "runCommand.mjs",
  "smoke.mjs",
  "stages.mjs",
]);

const HOST_API_PATTERNS = [
  /https?:\/\/api\.[a-z0-9.-]+\/api\/v1\/sites\b/i,
  /https?:\/\/api\.[a-z0-9.-]+\/v1\/projects\/[^/\s]+\/analytics\b/i,
];

test("AC-1 reusable workflow declares workflow_call and pluggable commands", () => {
  const yaml = readFileSync(join(root, ".github", "workflows", "post-merge-monitor.yml"), "utf8");
  assertGenericContract(yaml);
  assertWritePermissions(yaml);
  assert.match(yaml, /workflow_call:/);
  assert.match(yaml, /post-merge-monitor\/scripts\/run\.mjs/);
  assertNoHostApis(yaml);
});

test("AC-7 caller template uses reusable workflow and generic contract", () => {
  const yaml = readFileSync(
    join(root, "repo", "setup-repo", "assets", "ci", "github-post-merge-monitor.yml"),
    "utf8",
  );
  assert.match(yaml, /uses:\s*CodyTVWeber\/Public-AI\/\.github\/workflows\/post-merge-monitor\.yml@/);
  assertGenericContract(yaml);
  assertWritePermissions(yaml);
  assertNoHostApis(yaml);
});

test("AC-1 openRevert sets the Actions bot identity before revert", () => {
  const source = readFileSync(join(scriptsDir, "openRevert.mjs"), "utf8");
  assert.match(source, /github-actions\[bot\]/);
  assert.match(source, /41898282\+github-actions\[bot\]@users\.noreply\.github\.com/);
  assert.match(source, /ensureGitAuthor/);
});

test("AC-7 pack scripts stay on the generic module set", () => {
  const names = readdirSync(scriptsDir);
  const production = names.filter((row) => row.endsWith(".mjs") && !row.endsWith(".test.mjs"));
  for (const name of production) {
    assert.ok(EXPECTED_SCRIPT_FILES.has(name), `unexpected script ${name}`);
    assertNoHostApis(readFileSync(join(scriptsDir, name), "utf8"));
  }
  assert.equal(production.length, EXPECTED_SCRIPT_FILES.size);
});

test("AC-8 skill docs name the Actions post-merge path with pluggable commands", () => {
  const monitor = readFileSync(join(root, "development", "ship", "monitor", "monitor.md"), "utf8");
  const deploy = readFileSync(join(root, "development", "ship", "deploy", "deploy.md"), "utf8");
  const chain = readFileSync(
    join(root, "development", "chains", "apirvwdm", "apirvwdm.md"),
    "utf8",
  );
  const skill = readFileSync(join(root, "development", "ship", "post-merge-monitor", "SKILL.md"), "utf8");
  assert.match(monitor, /post-merge-monitor/);
  assert.match(deploy, /post-merge-monitor/);
  assert.match(chain, /post-merge-monitor/);
  assert.match(chain, /\[deploy\]/);
  assert.match(chain, /\[monitor\]/);
  assert.match(skill, /DEPLOY_CHECK_COMMAND|deploy_check_command/);
  assert.match(skill, /HEALTH_SAMPLE_COMMAND|health_sample_command/);
  assertNoHostApis(skill);
  assertNoHostApis(monitor);
  assertNoHostApis(deploy);
});

function assertGenericContract(text) {
  assert.match(text, /deploy_check_command:/);
  assert.match(text, /health_sample_command:/);
  assert.match(text, /DEPLOY_TOKEN:/);
  assert.match(text, /HEALTH_TOKEN:/);
  assert.match(text, /production_app_url:/);
  assert.match(text, /smoke_routes:/);
  assert.match(text, /monitor_ping_login:/);
}

function assertWritePermissions(text) {
  assert.match(text, /contents:\s*write/);
  assert.match(text, /pull-requests:\s*write/);
}

function assertNoHostApis(text) {
  for (const pattern of HOST_API_PATTERNS) {
    assert.doesNotMatch(text, pattern);
  }
}
