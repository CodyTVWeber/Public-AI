import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..", "..");
const scriptsDir = join(here);

test("AC-1 reusable workflow declares workflow_call and pluggable commands", () => {
  const yaml = readFileSync(join(root, ".github", "workflows", "post-merge-monitor.yml"), "utf8");
  assert.match(yaml, /workflow_call:/);
  assert.match(yaml, /deploy_check_command:/);
  assert.match(yaml, /health_sample_command:/);
  assert.match(yaml, /DEPLOY_TOKEN:/);
  assert.match(yaml, /HEALTH_TOKEN:/);
  assert.match(yaml, /production_app_url:/);
  assert.match(yaml, /smoke_routes:/);
  assert.match(yaml, /monitor_ping_login:/);
  assert.match(yaml, /post-merge-monitor\/scripts\/run\.mjs/);
  assert.doesNotMatch(yaml, /netlify/i);
  assert.doesNotMatch(yaml, /supabase/i);
});

test("AC-7 caller template uses reusable workflow without vendor names", () => {
  const yaml = readFileSync(
    join(root, "repo", "setup-repo", "assets", "ci", "github-post-merge-monitor.yml"),
    "utf8",
  );
  assert.match(yaml, /uses:\s*CodyTVWeber\/Public-AI\/\.github\/workflows\/post-merge-monitor\.yml@/);
  assert.match(yaml, /deploy_check_command:/);
  assert.match(yaml, /health_sample_command:/);
  assert.match(yaml, /DEPLOY_TOKEN:/);
  assert.match(yaml, /HEALTH_TOKEN:/);
  assert.doesNotMatch(yaml, /netlify/i);
  assert.doesNotMatch(yaml, /supabase/i);
  assert.doesNotMatch(yaml, /bolt-jojos/);
});

test("AC-7 pack scripts omit vendor modules and names", () => {
  const names = readdirSync(scriptsDir);
  assert.ok(!names.includes("netlifyDeploy.mjs"));
  assert.ok(!names.includes("supabaseHealth.mjs"));
  assert.ok(!names.includes("deployMatch.mjs"));
  const production = names.filter((row) => row.endsWith(".mjs") && !row.endsWith(".test.mjs"));
  for (const name of production) {
    const text = readFileSync(join(scriptsDir, name), "utf8");
    assert.doesNotMatch(text, /netlify/i);
    assert.doesNotMatch(text, /supabase/i);
  }
});

test("AC-8 skill docs name the Actions post-merge path without vendors", () => {
  const monitor = readFileSync(join(root, "development", "ship", "monitor", "monitor.md"), "utf8");
  const deploy = readFileSync(join(root, "development", "ship", "deploy", "deploy.md"), "utf8");
  const chain = readFileSync(
    join(root, "development", "chains", "align-to-monitor", "align-to-monitor.md"),
    "utf8",
  );
  const skill = readFileSync(join(root, "development", "ship", "post-merge-monitor", "SKILL.md"), "utf8");
  assert.match(monitor, /post-merge-monitor/);
  assert.match(deploy, /post-merge-monitor/);
  assert.match(chain, /merge → deploy → monitor/);
  assert.match(skill, /DEPLOY_CHECK_COMMAND|deploy_check_command/);
  assert.doesNotMatch(skill, /Netlify|Supabase/);
  assert.doesNotMatch(monitor, /Netlify|Supabase/);
  assert.doesNotMatch(deploy, /Netlify|Supabase/);
});
