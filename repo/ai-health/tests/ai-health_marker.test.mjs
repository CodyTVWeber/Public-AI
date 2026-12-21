import { test } from "node:test";
import assert from "node:assert/strict";
import { parseMarker } from "../ai-health_marker.mjs";

test("C-13 parseMarker accepts a valid marker", () => {
  const row = parseMarker({ slug: "AGENTS.md", grade: 2, tag: "ok", session: "s1" });
  assert.equal(row.slug, "AGENTS.md");
  assert.equal(row.grade, 2);
});

test("C-13 parseMarker drops invalid enum and unknown keys", () => {
  assert.equal(parseMarker({ slug: "AGENTS.md", grade: 9, tag: "ok", session: "s1" }), null);
  assert.equal(parseMarker({ slug: "AGENTS.md", grade: 2, tag: "nope", session: "s1" }), null);
  assert.equal(parseMarker({ slug: "AGENTS.md", grade: 2, tag: "ok", session: "s1", extra: 1 }), null);
  assert.equal(parseMarker({ slug: "/tmp/x", grade: 2, tag: "ok", session: "s1" }), null);
});
