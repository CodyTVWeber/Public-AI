import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseArgs } from "../intake-repo-issues_args.mjs";

test("parseArgs reads flags and loads hotspot folders", () => {
  const root = mkdtempSync(join(tmpdir(), "repo-issues-args-"));
  const path = join(root, "hotspots.json");
  try {
    writeFileSync(path, JSON.stringify({ folders: ["plan", { path: "repo/setup-repo" }, 3] }));
    const opts = parseArgs(["--input", "x.json", "--root", root, "--now", "2026-01-01T00:00:00Z", "--hotspots", path]);
    assert.equal(opts.input, "x.json");
    assert.equal(opts.root, root);
    assert.equal(opts.now, "2026-01-01T00:00:00Z");
    assert.deepEqual(opts.hotspots, ["plan", "repo/setup-repo"]);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("parseArgs accepts a hotspot array file and marks bad flags", () => {
  const root = mkdtempSync(join(tmpdir(), "repo-issues-args-"));
  const path = join(root, "list.json");
  try {
    writeFileSync(path, JSON.stringify(["a", "b"]));
    const opts = parseArgs(["--hotspots", path, "--help"]);
    assert.deepEqual(opts.hotspots, ["a", "b"]);
    assert.equal(opts.help, true);
    assert.equal(parseArgs(["--nope"]).bad, true);
    assert.equal(parseArgs(["--input"]).bad, true);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("parseArgs returns empty hotspots for invalid json", () => {
  const root = mkdtempSync(join(tmpdir(), "repo-issues-args-"));
  const path = join(root, "bad.json");
  try {
    writeFileSync(path, "not-json");
    assert.deepEqual(parseArgs(["--hotspots", path]).hotspots, []);
  } finally {
    rmSync(root, { recursive: true });
  }
});
