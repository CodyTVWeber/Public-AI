import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { loadJobs } from "../intake-repo-issues_load.mjs";

function tempRoot() {
  return mkdtempSync(join(tmpdir(), "repo-issues-load-"));
}

test("jobsFromInput maps a single repo fixture and areas from hotspots", async () => {
  const root = tempRoot();
  const path = join(root, "issues.json");
  try {
    writeFileSync(
      path,
      JSON.stringify({
        host: "github",
        owner: "acme",
        repo: "app",
        issues: [{ number: 1, title: "x" }],
        hotspots: ["plan"],
      }),
    );
    const jobs = await loadJobs({ input: path, root });
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].owner, "acme");
    assert.deepEqual(jobs[0].areas[0].name, "plan");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("jobsFromInput maps a repos list and writes unparsed for unknown shapes", async () => {
  const root = tempRoot();
  const good = join(root, "repos.json");
  const bad = join(root, "bad.json");
  try {
    writeFileSync(good, JSON.stringify({ repos: [{ owner: "a", repo: "b", issues: [] }] }));
    writeFileSync(bad, JSON.stringify({ not_a_repo: true }));
    const jobs = await loadJobs({ input: good, root });
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].repo, "b");
    const empty = await loadJobs({ input: bad, root });
    assert.deepEqual(empty, []);
    const unparsed = readFileSync(join(root, ".ai/intake/unparsed/repo-issues.jsonl"), "utf8");
    assert.match(unparsed, /not_a_repo/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("jobsFromConfig fetches issues and filters labels", async () => {
  const root = tempRoot();
  const config = join(root, "config.json");
  const envName = "INTAKE_REPO_ISSUES_TEST_TOKEN";
  const prior = process.env[envName];
  try {
    process.env[envName] = "test-token";
    writeFileSync(
      config,
      JSON.stringify({
        schedule: "weekly",
        labels: ["bug"],
        repos: [{ owner: "acme", repo: "app", token_env: envName }],
      }),
    );
    const fetchImpl = async () => ({
      ok: true,
      json: async () => [
        { number: 1, title: "keep", labels: [{ name: "bug" }], pull_request: undefined },
        { number: 2, title: "drop", labels: [{ name: "chore" }] },
      ],
    });
    const jobs = await loadJobs({ config, root, fetch: fetchImpl });
    assert.equal(jobs.length, 1);
    assert.equal(jobs[0].issues.length, 1);
    assert.equal(jobs[0].issues[0].number, 1);
  } finally {
    if (prior === undefined) delete process.env[envName];
    else process.env[envName] = prior;
    rmSync(root, { recursive: true });
  }
});

test("jobsFromConfig rejects a missing repos list", async () => {
  const root = tempRoot();
  mkdirSync(join(root, ".ai/intake"), { recursive: true });
  writeFileSync(join(root, ".ai/intake/repo-issues.json"), JSON.stringify({ repos: "nope" }));
  try {
    await assert.rejects(() => loadJobs({ root }), /repo-issues config/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("jobsFromInput writes unparsed for invalid json", async () => {
  const root = tempRoot();
  const path = join(root, "bad.txt");
  try {
    writeFileSync(path, "not-json");
    const jobs = await loadJobs({ input: path, root });
    assert.deepEqual(jobs, []);
    assert.match(readFileSync(join(root, ".ai/intake/unparsed/repo-issues.jsonl"), "utf8"), /not-json/);
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("jobsFromConfig uses config hotspots, include_prs, and string labels", async () => {
  const root = tempRoot();
  const config = join(root, "config.json");
  const envName = "INTAKE_REPO_ISSUES_TEST_TOKEN_B";
  const prior = process.env[envName];
  try {
    process.env[envName] = "test-token";
    writeFileSync(
      config,
      JSON.stringify({
        include_prs: true,
        hotspots: ["plan"],
        repos: [{ owner: "acme", repo: "app", tokenEnv: envName, labels: ["bug"], schedule: "daily", stale_days: 9 }],
      }),
    );
    const fetchImpl = async () => ({
      ok: true,
      json: async () => [
        { number: 1, title: "keep", labels: ["bug"], pull_request: {} },
        { number: 2, title: "drop", labels: ["chore"] },
      ],
    });
    const jobs = await loadJobs({ config, root, fetch: fetchImpl });
    assert.equal(jobs[0].include_prs, true);
    assert.equal(jobs[0].schedule, "daily");
    assert.equal(jobs[0].stale_days, 9);
    assert.deepEqual(jobs[0].hotspots, ["plan"]);
    assert.equal(jobs[0].issues.length, 1);
  } finally {
    if (prior === undefined) delete process.env[envName];
    else process.env[envName] = prior;
    rmSync(root, { recursive: true });
  }
});

test("jobsFromConfig surfaces a failed fetch", async () => {
  const root = tempRoot();
  const config = join(root, "config.json");
  const envName = "INTAKE_REPO_ISSUES_TEST_TOKEN_C";
  const prior = process.env[envName];
  try {
    process.env[envName] = "test-token";
    writeFileSync(config, JSON.stringify({ repos: [{ owner: "acme", repo: "app", token_env: envName }] }));
    const fetchImpl = async () => ({ ok: false, status: 500, json: async () => ({}) });
    await assert.rejects(() => loadJobs({ config, root, fetch: fetchImpl }), /issues page/);
  } finally {
    if (prior === undefined) delete process.env[envName];
    else process.env[envName] = prior;
    rmSync(root, { recursive: true });
  }
});

test("jobsFromInput keeps supplied areas and empty-label lists", async () => {
  const root = tempRoot();
  const path = join(root, "areas.json");
  try {
    writeFileSync(
      path,
      JSON.stringify({
        owner: "acme",
        repo: "app",
        labels: [],
        areas: [{ name: "custom", kind: "folder", tokens: ["custom"] }],
        issues: [{ number: 1, title: "x", labels: [] }],
      }),
    );
    const jobs = await loadJobs({ input: path, root });
    assert.equal(jobs[0].areas[0].name, "custom");
    assert.equal(jobs[0].issues.length, 1);
  } finally {
    rmSync(root, { recursive: true });
  }
});
