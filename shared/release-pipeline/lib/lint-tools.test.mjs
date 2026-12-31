import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  lintArchitecture,
  lintCleanCode,
  lintComplexity,
  lintDocs,
  lintImportCycles,
  lintNpmAudit,
  lintReleaseAge,
  lintStability,
} from "./lint-tools.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

test("clean-code calls the synced tool", () => {
  const ran = lintCleanCode(root, "HEAD");
  assert.equal(ran.status, 0, ran.stderr);
});

test("docs lint calls the synced tool", () => {
  const ran = lintDocs(root, "HEAD");
  assert.equal(ran.status, 0, ran.stderr);
});

test("import-cycles calls the synced tool", () => {
  const ran = lintImportCycles(root, ["--config", "shared/import-cycles.json"]);
  assert.equal(ran.status, 0, ran.stderr);
});

test("complexity calls the synced tool", () => {
  const ran = lintComplexity(root, ["--config", "shared/complexity.json", "--churn", "0", "--top", "1"]);
  assert.equal(ran.status, 0, ran.stderr);
});

test("architecture calls the synced tool", () => {
  const ran = lintArchitecture(root, ["--config", "shared/architecture.json"]);
  assert.equal(ran.status, 0, ran.stderr);
});

test("stability calls the synced tool", () => {
  const ran = lintStability(root, ["--config", "shared/stability.json", "--json"]);
  assert.ok(ran.status === 0 || ran.status === 1, ran.stderr);
  assert.match(ran.stdout, /"units"/);
});

test("release-age tool is installed", () => {
  const ran = lintReleaseAge(root, ["--help"]);
  assert.equal(ran.status, 0, ran.stderr);
});

test("npm-audit tool is installed", () => {
  const ran = lintNpmAudit(root, ["--help"]);
  assert.equal(ran.status, 0, ran.stderr);
});
