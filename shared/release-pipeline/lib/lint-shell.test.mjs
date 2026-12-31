import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { lintShell } from "./lint-shell.mjs";

test("valid script passes", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-lint-"));
  writeFileSync(join(root, "ok.sh"), "#!/usr/bin/env bash\necho ok\n");
  const report = lintShell(root, ["ok.sh"]);
  assert.equal(report.ok, true);
});

test("syntax error fails", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-lint-bad-"));
  writeFileSync(join(root, "bad.sh"), "#!/usr/bin/env bash\nif then\n");
  const report = lintShell(root, ["bad.sh"]);
  assert.equal(report.ok, false);
  assert.match(report.errors.join(" "), /bad.sh/);
});

test("default skips gitignored shell scripts", () => {
  const root = repoWithIgnoredBadScript();
  const report = lintShell(root, []);
  assert.equal(report.ok, true, report.errors.join("\n"));
});

test("include-untracked lints gitignored shell scripts", () => {
  const root = repoWithIgnoredBadScript();
  const report = lintShell(root, ["--include-untracked"]);
  assert.equal(report.ok, false);
  assert.match(report.errors.join(" "), /vendor\/bad\.sh/);
});

function repoWithIgnoredBadScript() {
  const root = mkdtempSync(join(tmpdir(), "rp-lint-git-"));
  git(root, ["init", "-q", "-b", "main"]);
  writeFileSync(join(root, "ok.sh"), "#!/usr/bin/env bash\necho ok\n");
  writeFileSync(join(root, ".gitignore"), "vendor/\n");
  mkdirSync(join(root, "vendor"));
  writeFileSync(join(root, "vendor/bad.sh"), "#!/usr/bin/env bash\nif then\n");
  git(root, ["add", "ok.sh", ".gitignore"]);
  return root;
}

function git(root, args) {
  const ran = spawnSync("git", ["-C", root, ...args], { encoding: "utf8" });
  assert.equal(ran.status, 0, ran.stderr);
}
