import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { fillSuggestedTimes, loadTodos, suggestedTime, withSuggestedTimes } from "../../todos.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const PACK = join(HERE, "../..");
const ADAPTER = join(PACK, "fixtures/todos-adapter.mjs");
const FIXTURE = JSON.parse(readFileSync(join(PACK, "fixtures/todos.json"), "utf8"));

describe("loadTodos", () => {
  test("fixture source reads pack todos.json", async () => {
    assert.deepEqual(await loadTodos({ source: "fixture", pack: PACK }), FIXTURE);
  });

  test("unknown source is null", async () => {
    assert.equal(await loadTodos({ source: "other", pack: PACK }), null);
  });

  test("adapter flag loads the example module", async () => {
    const todos = await loadTodos({ source: "adapter", pack: PACK, adapter: ADAPTER });
    assert.deepEqual(todos, FIXTURE);
  });

  test("config todos.adapter loads when the flag is absent", async () => {
    const todos = await loadTodos({ source: "adapter", pack: PACK, config: { todos: { adapter: ADAPTER } } });
    assert.deepEqual(todos, FIXTURE);
  });

  test("flag wins over config", async () => {
    const dir = mkdtempSync(join(tmpdir(), "todos-"));
    const other = join(dir, "other.mjs");
    writeFileSync(other, "export async function listOpenTodos() { return [{id:'x',text:'From flag',notes:'',tags:[],completed:false}]; }\n");
    try {
      const todos = await loadTodos({
        source: "adapter",
        pack: PACK,
        adapter: other,
        config: { todos: { adapter: ADAPTER } },
      });
      assert.equal(todos[0].text, "From flag");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("missing path names the adapter", async () => {
    await assert.rejects(() => loadTodos({ source: "adapter", pack: PACK }), /todos: missing adapter path/);
  });

  test("missing file is a load failure", async () => {
    await assert.rejects(
      () => loadTodos({ source: "adapter", pack: PACK, adapter: join(PACK, "fixtures/no-such-adapter.mjs") }),
      /todos: adapter failed to load/,
    );
  });

  test("missing listOpenTodos export", async () => {
    const dir = mkdtempSync(join(tmpdir(), "todos-"));
    const path = join(dir, "bad.mjs");
    writeFileSync(path, "export function other() { return []; }\n");
    try {
      await assert.rejects(
        () => loadTodos({ source: "adapter", pack: PACK, adapter: path }),
        /todos: adapter must export listOpenTodos/,
      );
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("non-array return", async () => {
    const dir = mkdtempSync(join(tmpdir(), "todos-"));
    const path = join(dir, "obj.mjs");
    writeFileSync(path, "export async function listOpenTodos() { return { id: 'x' }; }\n");
    try {
      await assert.rejects(
        () => loadTodos({ source: "adapter", pack: PACK, adapter: path }),
        /todos: adapter must return an array/,
      );
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("throw is generic and drops the inner message", async () => {
    const dir = mkdtempSync(join(tmpdir(), "todos-"));
    const path = join(dir, "boom.mjs");
    writeFileSync(path, "export async function listOpenTodos() { throw new Error('inner-fail'); }\n");
    try {
      await assert.rejects(() => loadTodos({ source: "adapter", pack: PACK, adapter: path }), /todos: adapter failed$/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

function item(extra = {}) {
  return { id: "x", text: "Task", notes: "", tags: [], completed: false, ...extra };
}

describe("suggestedTime", () => {
  test("explicit field wins over due and tag", () => {
    assert.equal(suggestedTime(item({
      suggested_time: "evening",
      due: "2026-12-10T08:30:00",
      tags: ["morning"],
    })), "evening");
  });

  test("invalid explicit falls through to due", () => {
    assert.equal(suggestedTime(item({ suggested_time: "noon", due: "15:00" })), "afternoon");
  });

  test("due hour wins over tag", () => {
    assert.equal(suggestedTime(item({ due: "12:00", tags: ["morning"] })), "midday");
  });

  test("tag wins when due has no hour", () => {
    assert.equal(suggestedTime(item({ due: "2026-12-10", tags: ["Afternoon"] })), "afternoon");
  });

  test("default is anytime", () => {
    assert.equal(suggestedTime(item()), "anytime");
  });

  test("maps due hour onto the enum", () => {
    const cases = [
      ["04:59", "anytime"],
      ["05:00", "morning"],
      ["10:59", "morning"],
      ["11:00", "midday"],
      ["13:59", "midday"],
      ["14:00", "afternoon"],
      ["16:59", "afternoon"],
      ["17:00", "evening"],
      ["21:59", "evening"],
      ["22:00", "anytime"],
      ["2026-12-10T08:30:00", "morning"],
      ["8:30 AM", "morning"],
      ["12:00 PM", "midday"],
      ["12:00 AM", "anytime"],
      ["3:15 PM", "afternoon"],
    ];
    for (const [due, want] of cases) {
      assert.equal(suggestedTime(item({ due })), want, due);
    }
  });

  test("due_time is a due clock", () => {
    assert.equal(suggestedTime(item({ due_time: "19:00" })), "evening");
  });
});

describe("withSuggestedTimes", () => {
  test("sets suggested_time on a copy", () => {
    const src = item({ tags: ["morning"] });
    assert.deepEqual(withSuggestedTimes([src]), [{ ...src, suggested_time: "morning" }]);
    assert.equal("suggested_time" in src, false);
  });
});

describe("fillSuggestedTimes", () => {
  test("fills todos and leaves a missing list alone", () => {
    const src = item({ tags: ["morning"] });
    assert.deepEqual(fillSuggestedTimes({ todos: [src] }).todos, [{ ...src, suggested_time: "morning" }]);
    assert.deepEqual(fillSuggestedTimes({ date: "2026-12-10" }), { date: "2026-12-10" });
  });
});
