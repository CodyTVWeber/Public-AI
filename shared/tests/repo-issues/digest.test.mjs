import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDigest } from "../../repo-issues/digest.mjs";
import { excludePullRequests } from "../../repo-issues/fetch.mjs";
import { windowFor, previousWindow } from "../../repo-issues/window.mjs";

const NOW = "2026-12-31T15:00:00Z";

test("weekly window id is stable for mid-week now", () => {
  const window = windowFor(NOW, "weekly");
  assert.equal(window.id, "2026-W53");
  assert.equal(window.start, "2026-12-28T00:00:00.000Z");
  const prev = previousWindow(window);
  assert.equal(prev.end, window.start);
});

test("trend deltas compare adjacent windows", () => {
  const issues = [
    { number: 1, title: "a", state: "open", created_at: "2026-12-30T00:00:00Z", updated_at: "2026-12-30T00:00:00Z" },
    { number: 2, title: "b", state: "open", created_at: "2026-12-22T00:00:00Z", updated_at: "2026-12-22T00:00:00Z" },
    { number: 3, title: "c", state: "closed", created_at: "2026-12-01T00:00:00Z", closed_at: "2026-12-30T00:00:00Z", updated_at: "2026-12-30T00:00:00Z" },
    { number: 4, title: "d", state: "closed", created_at: "2026-12-01T00:00:00Z", closed_at: "2026-12-23T00:00:00Z", updated_at: "2026-12-23T00:00:00Z" },
  ];
  const digest = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "weekly",
    now: NOW,
    issues,
  });
  assert.equal(digest.opened, 1);
  assert.equal(digest.closed, 1);
  assert.equal(digest.opened_delta, 0);
  assert.equal(digest.closed_delta, 0);
});

test("excludePullRequests drops pull requests", () => {
  const kept = excludePullRequests([
    { number: 9, title: "pr", pull_request: {} },
    { number: 10, title: "issue" },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].number, 10);
});
