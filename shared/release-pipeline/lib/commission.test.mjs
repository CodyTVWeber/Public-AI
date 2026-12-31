import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checkCommission } from "./commission.mjs";
import { applyDefaults } from "./defaults.mjs";

test("blocked with missing records", () => {
  const job = seed({ records: false });
  assert.match(checkCommission(job).reason, /missing record/);
});

test("staging verification rejected", () => {
  const job = seed({ staging: true });
  assert.match(checkCommission(job).reason, /staging verification/);
});

test("separation-of-duties violation blocks", () => {
  const job = seed({ samePerson: true });
  assert.match(checkCommission(job).reason, /separation-of-duties/);
});

test("row not in required status blocks", () => {
  const job = seed({ status: "Open" });
  assert.match(checkCommission(job).reason, /required status/);
});

test("check-only changes nothing", () => {
  const job = seed({});
  const before = readFileSync(join(job.root, "docs/matrix.md"), "utf8");
  const result = checkCommission({ ...job, apply: false });
  assert.equal(result.ok, true);
  assert.equal(readFileSync(join(job.root, "docs/matrix.md"), "utf8"), before);
});

test("apply marks rows", () => {
  const job = seed({});
  const result = checkCommission({ ...job, apply: true });
  assert.equal(result.ok, true);
  assert.match(readFileSync(join(job.root, "docs/matrix.md"), "utf8"), /Commissioned/);
});

function seed(opts) {
  const root = mkdtempSync(join(tmpdir(), "rp-com-"));
  mkdirSync(join(root, "docs"), { recursive: true });
  mkdirSync(join(root, "release/records"), { recursive: true });
  mkdirSync(join(root, "release/gates"), { recursive: true });
  writeFileSync(join(root, "docs/matrix.md"), `| id | app | a | b | c | ${opts.status || "Tested"} |\n`);
  if (opts.records !== false) writeRecords(root, opts);
  return {
    root,
    unit: "app",
    apply: false,
    config: applyDefaults({
      commissioning: {
        matrix_file: "docs/matrix.md",
        row_column: 2,
        status_column: 6,
        required_status: "Tested",
        done_status: "Commissioned",
        records: [
          { name: "production verification", path: "release/records/{unit}.production-verification", status: "passed" },
          { name: "independent review", path: "release/gates/independent-review.record", status: "passed", distinct: ["reviewer", "authors"] },
        ],
      },
    }),
  };
}

function writeRecords(root, opts) {
  writeFileSync(join(root, "release/records/app.production-verification"), [
    "status=passed",
    `environment=${opts.staging ? "staging" : "production"}`,
  ].join("\n") + "\n");
  writeFileSync(join(root, "release/gates/independent-review.record"), [
    "status=passed",
    `reviewer=${opts.samePerson ? "pat" : "reviewer-a"}`,
    "authors=pat",
  ].join("\n") + "\n");
}
