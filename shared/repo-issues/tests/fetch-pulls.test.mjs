import assert from "node:assert/strict";
import { test } from "node:test";
import { PAGE_SIZE, fetchMergedPulls } from "../fetch.mjs";

test("fetchMergedPulls soft-fails when fetch throws", async () => {
  const result = await fetchMergedPulls({
    repo: { owner: "acme", name: "app" },
    fetchImpl: async () => {
      throw new Error("offline");
    },
  });
  assert.equal(result.ok, false);
  assert.deepEqual(result.pulls, []);
  assert.match(result.reason, /offline/);
});

test("fetchMergedPulls keeps merged rows and paginates", async () => {
  const first = Array.from({ length: PAGE_SIZE }, (_, index) => ({
    number: index + 1,
    merged_at: index === 0 ? "2026-11-25T00:00:00Z" : null,
    created_at: "2026-11-24T00:00:00Z",
  }));
  const second = [
    { number: 999, merged_at: "2026-11-26T00:00:00Z", created_at: "2026-11-25T00:00:00Z" },
    { number: 1000, merged_at: null, created_at: "2026-11-25T00:00:00Z" },
  ];
  const pages = [first, second];
  let page = 0;
  const result = await fetchMergedPulls({
    repo: { owner: "acme", name: "app" },
    fetchImpl: async () => {
      const body = pages[page] || [];
      page += 1;
      return { ok: true, status: 200, json: async () => body };
    },
  });
  assert.equal(result.ok, true);
  assert.equal(page, 2);
  assert.deepEqual(
    result.pulls.map((row) => row.number),
    [1, 999],
  );
});

test("fetchMergedPulls returns no-repo when remote is missing", async () => {
  const result = await fetchMergedPulls({
    root: "/tmp",
    fetchImpl: async () => ({ ok: true, status: 200, json: async () => [] }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "no-repo");
});
