import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  CLEANUP_ACTION,
  cleanupRows,
  complexityBodyParts,
  coverageSimplifyHref,
  slimComplexity,
} from "../ai-health_sweep_complexity.mjs";
import { decideIssueAction, renderIssueBody } from "../ai-health_sweep_issue.mjs";
import { loadSweepChecks } from "../ai-health_sweep_load.mjs";
import { gitRoot } from "../ai-health_fs.mjs";

test("sweep_checks includes complexity after registry add", () => {
  const names = loadSweepChecks(gitRoot()).map((row) => row.name);
  assert.ok(names.includes("complexity"));
  const row = loadSweepChecks(gitRoot()).find((item) => item.name === "complexity");
  assert.match(row.run, /check-complexity\.mjs/);
  assert.match(row.run, /shared\/complexity\.json/);
  assert.match(row.run, /--json/);
});

test("slimComplexity keeps top file and folder hotspot fields", () => {
  const slim = slimComplexity({
    hotspots: {
      files: [{ path: "a.mjs", lines: 10, branches: 4, hotspot_score: 1.5, reasons: ["x"] }],
      folders: [{ path: "shared", files: 3, source_lines: 20, branches: 8, hotspot_score: 2.1 }],
    },
  });
  assert.deepEqual(slim.hotspots.files[0], {
    path: "a.mjs", lines: 10, branches: 4, score: 1.5,
  });
  assert.deepEqual(slim.hotspots.folders[0], {
    path: "shared", files: 3, lines: 20, branches: 8, score: 2.1,
  });
});

test("cleanup rows cover top file hotspots with coverage-first action", () => {
  const rows = cleanupRows({
    files: [
      { path: "hot.mjs", lines: 40, branches: 12, hotspot_score: 3 },
      { path: "cool.mjs", lines: 5, branches: 1, hotspot_score: 0.1 },
    ],
  }, { href: "" });
  assert.equal(rows.length, 2);
  assert.equal(rows[0].target, "hot.mjs");
  assert.equal(rows[0].kind, "file");
  assert.equal(rows[0].score, 3);
  assert.equal(rows[0].action, CLEANUP_ACTION);
  assert.equal(rows[0].action.includes("coverage"), true);
});

test("cleanup action links coverage rule when present", () => {
  const root = mkdtempSync(join(tmpdir(), "sweep-cx-link-"));
  try {
    mkdirSync(join(root, "shared"), { recursive: true });
    writeFileSync(join(root, "shared", "tests.md"), "# Tests\n\n## Coverage before simplify\nGate.\n");
    const href = coverageSimplifyHref(root);
    assert.equal(href, "shared/tests.md#coverage-before-simplify");
    const rows = cleanupRows({
      files: [{ path: "a.mjs", lines: 1, branches: 1, hotspot_score: 1 }],
    }, { href });
    assert.match(rows[0].action, /shared\/tests\.md#coverage-before-simplify/);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("coverageSimplifyHref skips when anchor absent", () => {
  const root = mkdtempSync(join(tmpdir(), "sweep-cx-nolink-"));
  try {
    mkdirSync(join(root, "shared"), { recursive: true });
    writeFileSync(join(root, "shared", "tests.md"), "# Tests\n\n## Coverage\nNo gate.\n");
    assert.equal(coverageSimplifyHref(root), "");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("coverageSimplifyHref finds main heading on this pack", () => {
  const href = coverageSimplifyHref(gitRoot());
  assert.equal(href, "shared/tests.md#coverage-before-simplify");
});

test("complexity cleanup rows keep weekly issue open like scrutinize", () => {
  const green = [{ name: "suite", exit: 0, fail_count: 0, warn_count: 0, top_offenders: [] }];
  assert.equal(
    decideIssueAction({
      checks: green,
      complexity: { cleanup: [{ target: "a.mjs", kind: "file", score: 2 }] },
      openIssue: null,
    }).action,
    "create",
  );
  assert.equal(
    decideIssueAction({
      checks: green,
      complexity: { cleanup: [] },
      openIssue: null,
    }).action,
    "none",
  );
});

test("issue body lists hotspot tables and cleanup rows", () => {
  const body = renderIssueBody({
    checks: [{ name: "complexity", exit: 0, fail_count: 0, warn_count: 0, duration: 1, top_offenders: [] }],
    sprawl: {},
    size: { folders: [], scrutinize: [], totals: { lines: 0, words: 0, source_lines: 0 } },
    issues: { skipped: true, reason: "no-token" },
    complexity: {
      hotspots: {
        files: [{ path: "a.mjs", lines: 10, branches: 2, score: 1.2 }],
        folders: [{ path: "shared", files: 2, lines: 30, branches: 4, score: 0.8 }],
      },
      cleanup: [{
        target: "a.mjs",
        kind: "file",
        lines: 10,
        branches: 2,
        score: 1.2,
        action: CLEANUP_ACTION,
      }],
    },
  }, { checks: [] });
  assert.match(body, /## Complexity hotspots/);
  assert.match(body, /\| a\.mjs \| 10 \| 2 \| 1\.2 \|/);
  assert.match(body, /## Cleanup/);
  assert.match(body, /genuine simplification/i);
  assert.match(complexityBodyParts({
    hotspots: { files: [], folders: [] },
    cleanup: [],
  }).join("\n"), /_none_/);
});
