import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, test } from "node:test";
import { buildOutcomes, leadTimeHours, median, percentile } from "./outcomes.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SIGNALS = join(HERE, "fixtures", "monitor-signals.jsonl");
const WINDOW = { firstDay: "2026-11-24", lastDay: "2026-11-30" };
const REPO = { owner: "acme", name: "app" };

describe("percentile", () => {
  test("median and p90 on a ten-value series", () => {
    const values = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
    assert.equal(median(values), 55);
    assert.equal(percentile(values, 90), 90);
  });

  test("empty input returns null", () => {
    assert.equal(median([]), null);
    assert.equal(percentile([], 90), null);
  });

  test("odd-length median picks the middle value", () => {
    assert.equal(median([3, 1, 2]), 2);
  });
});

describe("leadTimeHours", () => {
  test("count median and p90 from created to merged", () => {
    const pulls = [
      pull({ number: 1, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-24T10:00:00Z", merge_commit_sha: "aa" }),
      pull({ number: 2, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-24T20:00:00Z", merge_commit_sha: "bb" }),
      pull({ number: 3, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-25T06:00:00Z", merge_commit_sha: "cc" }),
    ];
    assert.deepEqual(leadTimeHours(pulls), { count: 3, median: 20, p90: 30 });
  });

  test("empty pulls yield zero count and nulls", () => {
    assert.deepEqual(leadTimeHours([]), { count: 0, median: null, p90: null });
  });

  test("drops pulls with invalid timestamps", () => {
    assert.deepEqual(
      leadTimeHours([
        pull({ number: 1, created_at: "nope", merged_at: "2026-11-24T10:00:00Z", merge_commit_sha: "aa" }),
        pull({ number: 2, created_at: "2026-11-25T00:00:00Z", merged_at: "2026-11-24T00:00:00Z", merge_commit_sha: "bb" }),
      ]),
      { count: 0, median: null, p90: null },
    );
  });
});

describe("buildOutcomes", () => {
  test("API failure returns null with a reason", async () => {
    const fetchImpl = async () => {
      throw new Error("network down");
    };
    const outcomes = await buildOutcomes({
      repo: REPO,
      window: WINDOW,
      signalsPath: SIGNALS,
      fetchImpl,
    });
    assert.equal(outcomes.leadTimeHours, null);
    assert.equal(outcomes.postMergeDefects, null);
    assert.match(outcomes.reason, /network down/);
  });

  test("links monitor defects to merged pulls by sha or pull ref", async () => {
    const pulls = [
      pull({ number: 41, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-25T01:00:00Z", merge_commit_sha: "aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa" }),
      pull({ number: 42, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-26T01:00:00Z", merge_commit_sha: "dddddddddddddddddddddddddddddddddddddddd" }),
      pull({ number: 99, created_at: "2026-10-01T00:00:00Z", merged_at: "2026-10-02T00:00:00Z", merge_commit_sha: "eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee" }),
    ];
    const outcomes = await buildOutcomes({
      repo: REPO,
      window: WINDOW,
      signalsPath: SIGNALS,
      fetchImpl: fakePulls(pulls),
    });
    assert.equal(outcomes.reason, null);
    assert.deepEqual(outcomes.leadTimeHours, { count: 2, median: 37, p90: 49 });
    assert.deepEqual(outcomes.postMergeDefects, { count: 2, perMergedPr: 1 });
  });

  test("accepts inline signals and short sha prefixes", async () => {
    const sha = "ffffffffffffffffffffffffffffffffffffffff";
    const outcomes = await buildOutcomes({
      repo: REPO,
      window: {},
      signals: [
        {
          source: "monitor",
          kind: "bug",
          refs: [],
          payload: { actual: `${sha.slice(0, 12)} boom`, context: "" },
        },
      ],
      fetchImpl: fakePulls([
        pull({ number: 7, created_at: "2026-11-24T00:00:00Z", merged_at: "2026-11-24T01:00:00Z", merge_commit_sha: sha }),
      ]),
    });
    assert.equal(outcomes.reason, null);
    assert.deepEqual(outcomes.leadTimeHours, { count: 1, median: 1, p90: 1 });
    assert.deepEqual(outcomes.postMergeDefects, { count: 1, perMergedPr: 1 });
  });

  test("zero merged pulls leaves defects-per-pr null", async () => {
    const outcomes = await buildOutcomes({
      repo: REPO,
      window: WINDOW,
      signals: [],
      fetchImpl: fakePulls([]),
    });
    assert.deepEqual(outcomes.postMergeDefects, { count: 0, perMergedPr: null });
  });
});

function pull(fields) {
  return {
    number: fields.number,
    created_at: fields.created_at,
    merged_at: fields.merged_at,
    merge_commit_sha: fields.merge_commit_sha,
    html_url: `https://example.test/acme/app/pull/${fields.number}`,
  };
}

function fakePulls(rows) {
  return async () => ({
    ok: true,
    status: 200,
    json: async () => rows,
  });
}
