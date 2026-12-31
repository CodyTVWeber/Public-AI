import { test } from "node:test";
import assert from "node:assert/strict";
import { excludePullRequests } from "../ai-health_issues_fetch.mjs";
import {
  analyzeIssues,
  buildAreaCatalog,
  isAutomationAuthor,
  titleSimilarity,
} from "../ai-health_issues_analyze.mjs";
import { issuesBodyParts, issuesReport, slimIssues } from "../ai-health_issues.mjs";
import { fixtureFiles, fixtureIssues, NOW } from "./ai-health_issues_fixture.mjs";

test("excludePullRequests drops pull_request rows", () => {
  const rows = excludePullRequests(fixtureIssues());
  assert.equal(rows.length, 4);
  assert.equal(rows.some((row) => row.number === 99), false);
});

test("analyzeIssues counts open closed labels and windows", () => {
  const rows = excludePullRequests(fixtureIssues());
  const report = analyzeIssues(rows, { now: NOW, areas: buildAreaCatalog(fixtureFiles()) });
  assert.equal(report.open, 3);
  assert.equal(report.closed, 1);
  assert.equal(report.by_label.find((row) => row.name === "docs")?.count, 2);
  assert.equal(report.opened.d7, 1);
  assert.equal(report.opened.d28, 2);
  assert.equal(report.closed_recent.d7, 1);
  assert.equal(report.authors.automation, 1);
  assert.equal(report.authors.human, 3);
});

test("stale detection uses 21 day floor on open issues", () => {
  const rows = excludePullRequests(fixtureIssues());
  const report = analyzeIssues(rows, { now: NOW, areas: [] });
  const nums = report.stale.map((row) => row.number).sort((a, b) => a - b);
  assert.deepEqual(nums, [1, 4]);
  assert.ok(report.stale.every((row) => row.days >= 21));
});

test("duplicate clusters use normalized title similarity", () => {
  assert.ok(titleSimilarity("feat: improve align skill docs", "feat: improve Align skill documentation") >= 0.6);
  const rows = excludePullRequests(fixtureIssues());
  const report = analyzeIssues(rows, { now: NOW, areas: [] });
  assert.equal(report.duplicates.length, 1);
  assert.deepEqual(report.duplicates[0].numbers, [1, 2]);
});

test("area map hits folders skills and chains from title or body", () => {
  const rows = excludePullRequests(fixtureIssues());
  const areas = buildAreaCatalog(fixtureFiles());
  const report = analyzeIssues(rows, { now: NOW, areas });
  const names = report.areas.map((row) => row.name);
  assert.ok(names.includes("shared"));
  assert.ok(names.includes("align"));
  assert.ok(names.includes("repo") || names.includes("development"));
});

test("isAutomationAuthor detects bots", () => {
  assert.equal(isAutomationAuthor({ login: "github-actions[bot]", type: "Bot" }), true);
  assert.equal(isAutomationAuthor({ login: "alice", type: "User" }), false);
});

test("issuesReport accepts injected issues and hotspot folders", async () => {
  const report = await issuesReport({
    issues: excludePullRequests(fixtureIssues()),
    files: fixtureFiles(),
    now: NOW,
    hotspotFolders: ["shared", "repo"],
  });
  assert.equal(report.skipped, false);
  assert.equal(report.open, 3);
  assert.ok(report.hotspot_overlap.some((row) => row.folder === "shared"));
  const body = issuesBodyParts(report).join("\n");
  assert.match(body, /## Issues/);
  assert.match(body, /### Stale/);
  assert.match(body, /### Duplicate clusters/);
  const slim = slimIssues(report);
  assert.equal(slim.skipped, false);
  assert.equal(slim.open, 3);
});

test("issuesReport skips gracefully without token", async () => {
  const report = await issuesReport({
    fetchIssues: async () => ({ ok: false, reason: "no-token", issues: [] }),
  });
  assert.equal(report.skipped, true);
  assert.equal(report.reason, "no-token");
  assert.match(issuesBodyParts(report).join("\n"), /skipped: no-token/);
});
