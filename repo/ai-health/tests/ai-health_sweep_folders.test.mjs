import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { folderMetrics, folderRows, sizeDelta } from "../ai-health_sweep_folders.mjs";
import { flagFolders } from "../ai-health_sweep_flags.mjs";
import { sizeHeadline } from "../ai-health_sweep_size.mjs";

test("folder metrics aggregate source test docs and largest file", () => {
  const root = mkdtempSync(join(tmpdir(), "sweep-folders-"));
  try {
    writeTree(root, {
      "shared/a.mjs": lines(10),
      "shared/scripts/b.mjs": lines(20),
      "shared/scripts/tests/b.test.mjs": lines(5),
      "shared/readme.md": "word ".repeat(40),
      "shared/scripts/big.mjs": lines(50),
    });
    const files = [
      "shared/a.mjs",
      "shared/scripts/b.mjs",
      "shared/scripts/tests/b.test.mjs",
      "shared/readme.md",
      "shared/scripts/big.mjs",
    ];
    const rows = folderRows(root, files, 3);
    const shared = rows.find((row) => row.folder === "shared");
    const scripts = rows.find((row) => row.folder === "shared/scripts");
    assert.ok(shared);
    assert.ok(scripts);
    assert.equal(shared.source_lines, 83);
    assert.equal(shared.test_lines, 6);
    assert.equal(shared.doc_words, 40);
    assert.equal(scripts.largest_file, "shared/scripts/big.mjs");
    assert.equal(scripts.largest_lines, 51);
    assert.equal(scripts.script_folder, true);
    assert.ok(scripts.test_ratio < 1);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("threshold flags emit scrutinize rows", () => {
  const rows = [
    {
      folder: "shared/scripts",
      files: 30,
      source_lines: 2000,
      test_lines: 10,
      test_ratio: 0.005,
      doc_words: 2000,
      largest_file: "shared/scripts/big.mjs",
      largest_lines: 400,
      total_lines: 2010,
      script_folder: true,
    },
  ];
  const flags = flagFolders(rows, {
    files_per_folder: 25,
    source_lines_per_folder: 1500,
    single_file_lines: 300,
    doc_words: 1500,
    test_ratio_min: 0.3,
  });
  const reasons = flags.map((row) => row.reason).sort();
  assert.deepEqual(reasons, ["doc_words", "files", "single_file", "source_lines", "test_ratio"]);
});

test("size delta treats reduction as positive removed", () => {
  const current = { totals: { lines: 80, words: 100, source_lines: 60 } };
  const prior = { totals: { lines: 100, words: 120, source_lines: 70 } };
  const delta = sizeDelta(current, prior);
  assert.equal(delta.lines.removed, 20);
  assert.equal(delta.source_lines.removed, 10);
  assert.equal(sizeHeadline(current, prior), "Net lines removed: 20");
});

test("folderMetrics respects depth cap", () => {
  const root = mkdtempSync(join(tmpdir(), "sweep-depth-"));
  try {
    writeTree(root, {
      "a/b/c/d/e.mjs": lines(3),
    });
    const files = ["a/b/c/d/e.mjs"];
    const shallow = folderMetrics(root, { depth: 2, files, thresholds: {} });
    const names = shallow.all_folders.map((row) => row.folder);
    assert.ok(names.includes("a"));
    assert.ok(names.includes("a/b"));
    assert.equal(names.includes("a/b/c"), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

function writeTree(root, files) {
  for (const [rel, body] of Object.entries(files)) {
    const path = join(root, rel);
    mkdirSync(join(path, ".."), { recursive: true });
    writeFileSync(path, body);
  }
}

function lines(n) {
  return Array.from({ length: n }, (_, i) => `line ${i}`).join("\n") + "\n";
}
