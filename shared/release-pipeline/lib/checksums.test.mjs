import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { checksumMismatches, writeChecksums } from "./checksums.mjs";

test("matching checksums pass", () => {
  const dir = mkdtempSync(join(tmpdir(), "rp-sum-"));
  writeFileSync(join(dir, "001.sql"), "SELECT 1;\n");
  const file = join(dir, "checksums.sha256");
  writeChecksums(dir, file);
  assert.deepEqual(checksumMismatches(dir, file), []);
});

test("changed migration fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "rp-sum-bad-"));
  writeFileSync(join(dir, "001.sql"), "SELECT 1;\n");
  const file = join(dir, "checksums.sha256");
  writeChecksums(dir, file);
  writeFileSync(join(dir, "001.sql"), "SELECT 2;\n");
  assert.deepEqual(checksumMismatches(dir, file), ["migration checksum mismatch"]);
});

test("missing checksums file fails", () => {
  const dir = mkdtempSync(join(tmpdir(), "rp-sum-miss-"));
  mkdirSync(join(dir, "empty"), { recursive: true });
  assert.deepEqual(checksumMismatches(dir, join(dir, "nope")), ["checksums file missing"]);
});
