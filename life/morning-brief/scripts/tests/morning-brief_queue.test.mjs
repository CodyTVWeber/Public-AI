import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildQueue,
  classifyUrgency,
  dedupeTodos,
  filterByTags,
  formatQueueDate,
  urgencyLabel,
} from "../../morning-brief_queue.mjs";

const PACK = join(dirname(fileURLToPath(import.meta.url)), "../..");
const TODOS = JSON.parse(readFileSync(join(PACK, "fixtures/morning-brief_queue.json"), "utf8"));
const CONFIG = JSON.parse(readFileSync(join(PACK, "fixtures/morning-brief_queue-config.json"), "utf8"));
const TODAY = "2026-12-12";

function ids(list) {
  return list.map((item) => item.id);
}

describe("filterByTags", () => {
  test("include work and exclude work partition every item", () => {
    const work = filterByTags(TODOS, { include_tags: ["work"] });
    const rest = filterByTags(TODOS, { exclude_tags: ["work"] });
    const workIds = new Set(ids(work));
    const restIds = new Set(ids(rest));
    for (const id of workIds) assert.equal(restIds.has(id), false);
    assert.deepEqual([...workIds, ...restIds].sort(), ids(TODOS).sort());
  });

  test("include-only drops missing tags", () => {
    const got = filterByTags(TODOS, { include_tags: ["work"] });
    assert.equal(got.some((item) => item.id === "u1"), false);
    assert.equal(got.some((item) => item.id === "h1"), false);
    assert.equal(got.some((item) => item.id === "w1"), true);
  });

  test("exclude-only keeps missing tags", () => {
    const got = filterByTags(TODOS, { exclude_tags: ["work"] });
    assert.deepEqual(ids(got).sort(), ["h1", "u1"]);
  });

  test("include then exclude drops the overlap", () => {
    const got = filterByTags(TODOS, { include_tags: ["work"], exclude_tags: ["alpha"] });
    assert.equal(got.some((item) => item.id === "a1"), false);
    assert.equal(got.some((item) => item.id === "b1"), true);
  });

  test("empty filters return the list", () => {
    assert.equal(filterByTags(TODOS, {}), TODOS);
    assert.equal(filterByTags(TODOS, { include_tags: [], exclude_tags: [] }), TODOS);
  });
});

describe("dedupeTodos", () => {
  test("source_id keeps the first row and the earlier due", () => {
    const got = dedupeTodos(TODOS.filter((item) => item.source_id === "src-100"));
    assert.equal(got.length, 1);
    assert.equal(got[0].id, "a1");
    assert.equal(got[0].text, "Ship Project A milestone");
    assert.equal(got[0].due, "2026-12-10");
  });

  test("normalized title collapses punctuation case and space", () => {
    const pair = TODOS.filter((item) => item.id === "b1" || item.id === "b2");
    const got = dedupeTodos(pair);
    assert.equal(got.length, 1);
    assert.equal(got[0].id, "b1");
    assert.equal(got[0].due, "2026-12-12");
  });

  test("blank source_id falls through to title", () => {
    const rows = [
      { id: "x", source_id: "  ", text: "Same title." },
      { id: "y", text: "same title" },
    ];
    const got = dedupeTodos(rows);
    assert.equal(got.length, 1);
    assert.equal(got[0].id, "x");
  });

  test("later duplicate can lower numeric priority", () => {
    const got = dedupeTodos([
      { id: "x", source_id: "p", text: "One", priority: 5 },
      { id: "y", source_id: "p", text: "Two", priority: 2 },
    ]);
    assert.equal(got[0].text, "One");
    assert.equal(got[0].priority, 2);
  });
});

describe("classifyUrgency", () => {
  test("yesterday is overdue", () => {
    assert.equal(classifyUrgency("2026-12-11", TODAY), "overdue");
    assert.equal(urgencyLabel("overdue"), "OVERDUE");
  });

  test("today matches the date", () => {
    assert.equal(classifyUrgency("2026-12-12", TODAY), "today");
    assert.equal(urgencyLabel("today"), "TODAY");
  });

  test("plus one and plus seven are week", () => {
    assert.equal(classifyUrgency("2026-12-13", TODAY), "week");
    assert.equal(classifyUrgency("2026-12-19", TODAY), "week");
    assert.equal(urgencyLabel("week"), "THIS WK");
  });

  test("plus eight and missing due are later", () => {
    assert.equal(classifyUrgency("2026-12-20", TODAY), "later");
    assert.equal(classifyUrgency("", TODAY), "later");
    assert.equal(classifyUrgency(undefined, TODAY), "later");
    assert.equal(urgencyLabel("later"), "LATER");
  });
});

describe("buildQueue", () => {
  test("routes by config order and sorts by urgency then due", () => {
    const queue = buildQueue(TODOS, CONFIG, TODAY);
    assert.deepEqual(queue.sections.map((s) => s.id), ["alpha", "beta", "ops"]);
    assert.deepEqual(ids(queue.sections[0].items), ["a1", "d1"]);
    assert.equal(queue.sections[0].items[0].due, "2026-12-10");
    assert.deepEqual(ids(queue.sections[1].items), ["b1"]);
    assert.deepEqual(ids(queue.sections[2].items), ["f1", "w1", "c1", "e1"]);
    assert.equal(queue.sections[2].items[0].urgency, "today");
    assert.equal(queue.sections[2].items[1].urgency, "week");
    assert.equal(queue.sections[2].items[2].due, "2026-12-20");
    assert.equal(queue.sections[2].items[3].due_text, "");
  });

  test("header counts follow shown items", () => {
    const queue = buildQueue(TODOS, CONFIG, TODAY);
    assert.deepEqual(queue.counts, { overdue: 1, today: 2, week: 2, later: 2 });
    assert.equal(queue.date_label, "SAT 12/12/2026");
    assert.equal(queue.footer, "Project A · Project B · Operations");
    assert.equal(queue.sections[2].note, "Catch-all work");
  });

  test("drops unmatched rows when no default section exists", () => {
    const config = {
      title: "Alpha only",
      sections: [{ id: "alpha", name: "Project A", match_tags: ["alpha"] }],
    };
    const queue = buildQueue(TODOS, config, TODAY);
    assert.deepEqual(ids(queue.sections[0].items), ["a1", "d1"]);
    assert.equal(queue.sections.length, 1);
  });

  test("exclude_tags on config drops work from a personal view", () => {
    const config = { title: "Personal", exclude_tags: ["work"], sections: [{ id: "all", name: "All", default: true }] };
    const queue = buildQueue(TODOS, config, TODAY);
    assert.deepEqual(ids(queue.sections[0].items).sort(), ["h1", "u1"]);
  });
});

describe("formatQueueDate", () => {
  test("formats weekday and US date", () => {
    assert.equal(formatQueueDate("2026-12-12"), "SAT 12/12/2026");
    assert.equal(formatQueueDate(""), "");
  });
});
