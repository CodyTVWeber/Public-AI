import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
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
