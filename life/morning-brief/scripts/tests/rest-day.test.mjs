import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { filterTodos, loadRestDay } from "../../rest-day.mjs";

const garden = { id: "g", text: "Water the garden", notes: "", tags: [], area: "yard", completed: false };
const invoice = { id: "i", text: "Send invoice", notes: "", tags: ["admin"], area: "desk", completed: false };
const other = { id: "o", text: "Fold laundry", notes: "", tags: [], area: "home", completed: false };
const ALL = [garden, invoice, other];

function profile(extra = {}) {
  return {
    weekdays: [0, 6],
    allow_areas: [],
    allow_tags: [],
    override_tags: [],
    allow_keywords: [],
    deny_keywords: [],
    ...extra,
  };
}

describe("loadRestDay", () => {
  test("missing file → null", () => {
    assert.equal(loadRestDay("/no/such/rest-day.json"), null);
  });

  test("reads JSON object", () => {
    const dir = mkdtempSync(join(tmpdir(), "rd-"));
    const path = join(dir, "p.json");
    writeFileSync(path, JSON.stringify(profile({ allow_keywords: ["garden"] })));
    try {
      assert.deepEqual(loadRestDay(path).allow_keywords, ["garden"]);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("filterTodos", () => {
  test("null profile → no extra filter", () => {
    assert.deepEqual(filterTodos(ALL, { profile: null, weekday: 0 }), ALL);
  });

  test("empty allow lists → no extra filter", () => {
    assert.deepEqual(filterTodos(ALL, { profile: profile({ deny_keywords: ["invoice"] }), weekday: 0 }), ALL);
  });

  test("weekday outside set → no extra filter", () => {
    const filled = profile({ allow_keywords: ["garden"], deny_keywords: ["invoice"] });
    assert.deepEqual(filterTodos(ALL, { profile: filled, weekday: 3 }), ALL);
  });

  test("allow keyword keeps a match", () => {
    const filled = profile({ allow_keywords: ["garden"] });
    assert.deepEqual(filterTodos(ALL, { profile: filled, weekday: 0 }).map((t) => t.id), ["g"]);
  });

  test("deny keyword drops a match", () => {
    const filled = profile({ allow_keywords: ["garden", "invoice"], deny_keywords: ["invoice"] });
    assert.deepEqual(filterTodos([garden, invoice], { profile: filled, weekday: 0 }).map((t) => t.id), ["g"]);
  });

  test("override tag beats deny", () => {
    const billed = { ...invoice, tags: ["keep"] };
    const filled = profile({
      allow_keywords: ["invoice", "garden"],
      deny_keywords: ["invoice"],
      override_tags: ["keep"],
    });
    assert.deepEqual(filterTodos([garden, billed], { profile: filled, weekday: 0 }).map((t) => t.id), ["g", "i"]);
  });

  test("keyword uses word boundary", () => {
    const gardener = { id: "x", text: "Call the gardener", notes: "", tags: [], area: "", completed: false };
    const filled = profile({ allow_keywords: ["garden"] });
    assert.deepEqual(filterTodos([garden, gardener], { profile: filled, weekday: 0 }).map((t) => t.id), ["g"]);
  });

  test("allow tags keep a tagged todo and drop others", () => {
    const tagged = { ...invoice, id: "t", text: "Fold laundry", tags: ["admin"] };
    const filled = profile({ allow_tags: ["admin"] });
    assert.deepEqual(filterTodos([garden, tagged], { profile: filled, weekday: 0 }).map((t) => t.id), ["t"]);
  });

  test("allow area restricts when set", () => {
    const filled = profile({ allow_areas: ["yard"] });
    assert.deepEqual(filterTodos(ALL, { profile: filled, weekday: 6 }).map((t) => t.id), ["g"]);
  });

  test("exclude_tags drops matches when allow lists are empty", () => {
    const tagged = { ...other, tags: ["work"] };
    const filled = profile({ exclude_tags: ["work"] });
    assert.deepEqual(filterTodos([garden, tagged], { profile: filled, weekday: 0 }).map((t) => t.id), ["g"]);
  });

  test("exclude_tags is case-insensitive", () => {
    const tagged = { ...other, tags: ["WORK"] };
    const filled = profile({ exclude_tags: ["work"] });
    assert.deepEqual(filterTodos([tagged], { profile: filled, weekday: 0 }), []);
  });

  test("weekday outside set ignores exclude_tags", () => {
    const tagged = { ...other, tags: ["work"] };
    const filled = profile({ exclude_tags: ["work"] });
    assert.deepEqual(filterTodos([tagged], { profile: filled, weekday: 3 }), [tagged]);
  });
});

describe("rest-day pack defaults", () => {
  test("module source has no garden or invoice literals", async () => {
    const { readFileSync } = await import("node:fs");
    const src = readFileSync(join(dirname(fileURLToPath(import.meta.url)), "../../rest-day.mjs"), "utf8");
    assert.equal(/garden|invoice/i.test(src), false);
  });
});
