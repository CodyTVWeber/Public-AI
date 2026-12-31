import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..", "..");

test("AC-1 reusable workflow declares workflow_call and secrets", () => {
  const yaml = readFileSync(join(root, ".github", "workflows", "post-merge-monitor.yml"), "utf8");
  assert.match(yaml, /workflow_call:/);
  assert.match(yaml, /NETLIFY_AUTH_TOKEN:/);
  assert.match(yaml, /SUPABASE_ACCESS_TOKEN:/);
  assert.match(yaml, /production_app_url:/);
  assert.match(yaml, /supabase_project_ref:/);
  assert.match(yaml, /smoke_routes:/);
  assert.match(yaml, /monitor_ping_login:/);
  assert.match(yaml, /skip_deploy:/);
  assert.match(yaml, /skip_health:/);
  assert.match(yaml, /post-merge-monitor\/scripts\/run\.mjs/);
});

test("AC-7 caller template uses reusable workflow and example placeholders only", () => {
  const yaml = readFileSync(
    join(root, "repo", "setup-repo", "assets", "ci", "github-post-merge-monitor.yml"),
    "utf8",
  );
  assert.match(yaml, /uses:\s*CodyTVWeber\/Public-AI\/\.github\/workflows\/post-merge-monitor\.yml@/);
  assert.match(yaml, /example\.netlify\.app/);
  assert.match(yaml, /example-site/);
  assert.match(yaml, /exampleref/);
  assert.doesNotMatch(yaml, /bolt-jojos/);
  assert.doesNotMatch(yaml, /vzqgztjdjmrtzhalvokp/);
});

test("AC-8 skill docs name the Actions post-merge path", () => {
  const monitor = readFileSync(join(root, "development", "ship", "monitor", "monitor.md"), "utf8");
  const deploy = readFileSync(join(root, "development", "ship", "deploy", "deploy.md"), "utf8");
  const chain = readFileSync(
    join(root, "development", "chains", "align-to-monitor", "align-to-monitor.md"),
    "utf8",
  );
  assert.match(monitor, /post-merge-monitor/);
  assert.match(deploy, /post-merge-monitor/);
  assert.match(chain, /merge → deploy → monitor/);
  assert.match(chain, /post-merge-monitor/);
});
