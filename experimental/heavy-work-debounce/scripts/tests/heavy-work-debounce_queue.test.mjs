import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { afterEach, test } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "heavy-work-debounce_queue.mjs");
const dirs = [];

afterEach(() => {
  while (dirs.length) rmSync(dirs.pop(), { recursive: true, force: true });
});

test("empty queue", () => {
  const env = workspace();
  const out = run(env, ["--quiet-seconds", "60", "--now", "100000"]);
  assert.equal(out.status, 2);
  assert.equal(out.body.status, "empty");
  assert.deepEqual(out.body.ids, []);
});

test("waiting inside quiet window", () => {
  const env = workspace();
  writeFileSync(env.queue, "job-a 90000\n");
  const out = run(env, ["--quiet-seconds", "30", "--now", "100000"]);
  assert.equal(out.status, 1);
  assert.equal(out.body.status, "waiting");
  assert.deepEqual(out.body.ids, ["job-a"]);
  assert.equal(out.body.latestAgeMs, 10000);
});

test("ready after quiet window", () => {
  const env = workspace();
  writeFileSync(env.queue, '{"id":"job-a","ts":50000}\n{"id":"job-b","timestamp":60000}\n');
  const out = run(env, ["--quiet-seconds", "30", "--now", "100000"]);
  assert.equal(out.status, 0);
  assert.equal(out.body.status, "ready");
  assert.deepEqual(out.body.ids, ["job-a", "job-b"]);
  assert.equal(out.body.latestAgeMs, 40000);
});

test("dedupes tombstones and batch duplicates", () => {
  const env = workspace();
  writeFileSync(env.tombstone, "done-1\n");
  writeFileSync(
    env.queue,
    [
      "done-1 1000",
      "keep 2000",
      "keep 3000",
      '{"id":"keep","ts":2500}',
      "other 4000",
    ].join("\n"),
  );
  const out = run(env, ["--quiet-minutes", "1", "--now", "100000"]);
  assert.equal(out.status, 0);
  assert.deepEqual(out.body.ids, ["keep", "other"]);
  assert.equal(out.body.items[0].ts, 3000);
});

test("mark-done appends tombstones only when ready", () => {
  const env = workspace();
  writeFileSync(env.queue, "job-a 1000\njob-b 2000\n");
  writeFileSync(env.tombstone, "prior\n");
  const waiting = run(env, ["--quiet-seconds", "60", "--now", "3000", "--mark-done"]);
  assert.equal(waiting.status, 1);
  assert.equal(readFileSync(env.tombstone, "utf8"), "prior\n");
  const ready = run(env, ["--quiet-seconds", "1", "--now", "10000", "--commit"]);
  assert.equal(ready.status, 0);
  assert.equal(readFileSync(env.tombstone, "utf8"), "prior\njob-a\njob-b\n");
});

test("usage on bad flags", () => {
  const env = workspace();
  const out = spawnSync(process.execPath, [SCRIPT, "--queue", env.queue], { encoding: "utf8" });
  assert.equal(out.status, 3);
});

function workspace() {
  const dir = mkdtempSync(join(tmpdir(), "hwd-"));
  dirs.push(dir);
  return {
    dir,
    queue: join(dir, "queue.jsonl"),
    tombstone: join(dir, "done.txt"),
  };
}

function run(env, extra) {
  const args = [SCRIPT, "--queue", env.queue, "--tombstone", env.tombstone, ...extra];
  const result = spawnSync(process.execPath, args, { encoding: "utf8" });
  return {
    status: result.status,
    body: result.stdout.trim() ? JSON.parse(result.stdout) : null,
    err: result.stderr,
  };
}
