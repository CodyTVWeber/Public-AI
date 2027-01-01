import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { countChangePaths, gitHistory } from "./git-evidence.mjs";
import { execFileSync } from "node:child_process";

test("counts Change-Path trailers", () => {
  assert.deepEqual(countChangePaths([]), { fast: 0, full: 0 });
  assert.deepEqual(
    countChangePaths([
      "feat: a\n\nChange-Path: fast\n",
      "feat: b\n\nChange-Path: full\n",
      "feat: c\n\nChange-Path: FAST\n",
      "feat: d\n",
    ]),
    { fast: 2, full: 1 },
  );
});

test("gitHistory counts commits types and change paths", () => {
  const root = mkdtempSync(join(tmpdir(), "git-evidence-"));
  try {
    run(root, ["init"]);
    run(root, ["config", "user.email", "dev.example"]);
    run(root, ["config", "user.name", "Dev"]);
    writeFileSync(join(root, "README.md"), "one\n");
    run(root, ["add", "README.md"]);
    run(root, ["commit", "-m", "feat: seed\n\nChange-Path: fast\n"]);
    writeFileSync(join(root, "README.md"), "two\n");
    run(root, ["add", "README.md"]);
    run(root, ["commit", "-m", "docs: note\n\nChange-Path: full\n"]);
    const history = gitHistory(root);
    assert.equal(history.commits, 2);
    assert.equal(history.byType.feat, 1);
    assert.equal(history.byType.docs, 1);
    assert.deepEqual(history.changePaths, { fast: 1, full: 1 });
    assert.equal(history.reverts, 0);
    assert.match(history.commit, /^[0-9a-f]+$/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function run(cwd, args) {
  execFileSync("git", args, { cwd, encoding: "utf8" });
}
