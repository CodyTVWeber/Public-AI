import { test } from "node:test";
import assert from "node:assert/strict";
import { buildDigest, digestContext, digestSourceId, digestTitle } from "../digest.mjs";
import { excludePullRequests } from "../fetch.mjs";

const NOW = "2026-12-31T15:00:00Z";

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
  assert.equal(digestSourceId(digest), "github/acme/app/2026-W53");
  assert.equal(digestTitle(digest), "Issue digest acme/app 2026-W53");
  assert.match(digestContext(digest), /opened: 1 \(Δ0\)/);
});

test("malformed rows leave the digest and hotspot folders can overlap", () => {
  const digest = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "daily",
    now: NOW,
    issues: [
      { number: 9, title: "  " },
      {
        number: 10,
        title: "plan: fix save",
        state: "open",
        created_at: "2026-12-31T01:00:00Z",
        updated_at: "2026-12-31T01:00:00Z",
      },
    ],
    hotspots: ["plan"],
    areas: [{ name: "plan", kind: "folder", tokens: ["plan"] }],
  });
  assert.equal(digest.malformed.length, 1);
  assert.equal(digest.opened, 1);
  assert.match(digestContext(digest), /hotspots: plan #10/);
});

test("excludePullRequests drops pull requests", () => {
  const kept = excludePullRequests([
    { number: 9, title: "pr", pull_request: {} },
    { number: 10, title: "issue" },
  ]);
  assert.equal(kept.length, 1);
  assert.equal(kept[0].number, 10);
});

test("include_prs keeps pull requests in the digest window", () => {
  const digest = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "weekly",
    now: NOW,
    include_prs: true,
    issues: [
      { number: 90, title: "pr", pull_request: {}, state: "open", created_at: "2026-12-30T00:00:00Z", updated_at: "2026-12-30T00:00:00Z" },
    ],
  });
  assert.equal(digest.opened, 1);
});

test("context formats duplicates, positive deltas, and closed without closed_at", () => {
  const digest = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "weekly",
    now: NOW,
    issues: [
      { number: 10, title: "login fails on save", state: "open", created_at: "2026-12-30T00:00:00Z", updated_at: "2026-12-30T00:00:00Z" },
      { number: 11, title: "login fails on save!", state: "open", created_at: "2026-12-30T01:00:00Z", updated_at: "2026-12-30T01:00:00Z" },
      { number: 12, title: "old close", state: "closed", created_at: "2026-11-01T00:00:00Z", updated_at: "2026-12-30T00:00:00Z" },
      { number: 13, title: "prior open", state: "open", created_at: "2026-12-22T00:00:00Z", updated_at: "2026-12-22T00:00:00Z" },
    ],
  });
  assert.ok(digest.opened_delta > 0);
  assert.match(digestContext(digest), /duplicates: #10 #11/);
  assert.match(digestContext(digest), /opened: 2 \(Δ\+/);
  assert.equal(digest.closed, 1);
});

test("stampMs accepts a numeric now and falls back for bad strings", () => {
  const digest = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "daily",
    now: Date.parse(NOW),
    issues: [],
  });
  assert.equal(digest.window.id, "2026-12-31");
  const fallback = buildDigest({
    host: "github",
    owner: "acme",
    repo: "app",
    schedule: "daily",
    now: "not-a-date",
    issues: [],
  });
  assert.match(fallback.window.id, /^\d{4}-\d{2}-\d{2}$/);
});
