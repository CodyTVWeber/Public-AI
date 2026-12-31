import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fingerprintOf, queuePath, readQueue } from "../../../signal.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const tool = join(here, "..", "intake-repo-issues.mjs");
const fixture = join(here, "fixtures", "issues-window.json");
const malformed = join(here, "fixtures", "issues-malformed.json");
const NOW = "2026-12-31T15:00:00Z";

function run(args) {
  return spawnSync(process.execPath, [tool, ...args], {
    encoding: "utf8",
    env: process.env,
  });
}

function tempRoot() {
  return mkdtempSync(join(tmpdir(), "intake-repo-issues-"));
}

function queued(root) {
  return readQueue(queuePath(root));
}

test("window aggregation emits one digest signal per repo", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", fixture, "--root", root, "--now", NOW]);
    assert.equal(got.status, 0, got.stderr);
    const lines = got.stdout.trim().split("\n");
    assert.equal(lines.length, 1);
    const row = JSON.parse(lines[0]);
    assert.equal(row.source, "repo-issues");
    assert.equal(row.payload.source_id, "github/acme/app/2026-W53");
    assert.equal(row.title, "Issue digest acme/app 2026-W53");
    assert.equal(row.tier, "pull");
    assert.match(row.payload.actual, /opened 1/);
    assert.match(row.payload.actual, /closed 1/);
    assert.match(row.payload.context, /themes:/);
    assert.match(row.payload.context, /#12/);
    assert.match(row.payload.context, /duplicates: #10 #11/);
    assert.match(row.payload.context, /stale: #14 #10 #11/);
    assert.match(row.payload.context, /hotspots:.*plan-implement-review #12/);
    assert.match(row.payload.context, /repo\/setup-repo #13/);
    assert.equal(row.fingerprint, fingerprintOf(row));
    const queue = queued(root);
    assert.equal(queue.length, 1);
    assert.equal(queue[0].fingerprint, row.fingerprint);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("re-run in the same window keeps the fingerprint and one queue line", () => {
  const root = tempRoot();
  try {
    const first = run(["--input", fixture, "--root", root, "--now", NOW]);
    const second = run(["--input", fixture, "--root", root, "--now", NOW]);
    assert.equal(first.status, 0);
    assert.equal(second.status, 0);
    const a = JSON.parse(first.stdout.trim());
    const b = JSON.parse(second.stdout.trim());
    assert.equal(a.payload.source_id, b.payload.source_id);
    assert.equal(a.fingerprint, b.fingerprint);
    assert.equal(queued(root).length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("trend math uses the previous window", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", fixture, "--root", root, "--now", NOW]);
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.match(row.payload.actual, /opened 1 \(Δ0\)/);
    assert.match(row.payload.actual, /closed 1 \(Δ0\)/);
    assert.match(row.payload.context, /opened: 1 \(Δ0\)/);
    assert.match(row.payload.context, /closed: 1 \(Δ0\)/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("pull requests are excluded by default", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", fixture, "--root", root, "--now", NOW]);
    assert.equal(got.status, 0);
    const row = JSON.parse(got.stdout.trim());
    assert.doesNotMatch(row.payload.context, /#90/);
    assert.match(row.payload.actual, /opened 1/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("malformed items go to the unparsed lane", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", fixture, "--root", root, "--now", NOW]);
    assert.equal(got.status, 0);
    const path = join(root, ".ai/intake/unparsed/repo-issues.jsonl");
    assert.equal(existsSync(path), true);
    const row = JSON.parse(readFileSync(path, "utf8").trim().split("\n").at(-1));
    assert.equal(row.number, 91);
    assert.equal(row.title, "");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("a malformed batch writes unparsed and prints nothing", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", malformed, "--root", root, "--now", NOW]);
    assert.equal(got.status, 0);
    assert.equal(got.stdout, "");
    const path = join(root, ".ai/intake/unparsed/repo-issues.jsonl");
    assert.equal(existsSync(path), true);
    assert.equal(queued(root).length, 0);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("help exits 0 and a bad flag exits 2", () => {
  assert.equal(run(["--help"]).status, 0);
  assert.match(run(["--help"]).stdout, /Usage: intake-repo-issues/);
  assert.equal(run(["--nope"]).status, 2);
});

test("a missing config fails the run", () => {
  const root = tempRoot();
  try {
    const got = run(["--root", root, "--config", join(root, "missing.json")]);
    assert.equal(got.status, 1);
    assert.match(got.stderr, /intake-repo-issues:/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("omitting --now still appends a digest signal", () => {
  const root = tempRoot();
  try {
    const got = run(["--input", fixture, "--root", root]);
    assert.equal(got.status, 0, got.stderr);
    const row = JSON.parse(got.stdout.trim());
    assert.equal(row.source, "repo-issues");
    assert.equal(queued(root).length, 1);
    assert.match(row.created, /^\d{4}-/);
  } finally {
    rmSync(root, { recursive: true });
  }
});
