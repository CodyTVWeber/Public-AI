import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { WORDS, normalizeText } from "../../../shared/fingerprint.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "dedupe-tasks.mjs");

test("words mode keeps underscore in the dedupe key", () => {
  assert.equal(normalizeText("call_vendor", WORDS), "call_vendor");
  assert.equal(normalizeText("  Book   ROOM!! ", WORDS), "book room");
});

test("script matches strings after words normalize", () => {
  const dir = mkdtempSync(join(tmpdir(), "dedupe-"));
  try {
    const neu = join(dir, "n.json");
    const old = join(dir, "e.json");
    writeFileSync(neu, JSON.stringify(["Call the vendor.", "Book room", "  book   ROOM!! "]));
    writeFileSync(old, JSON.stringify(["call the vendor"]));
    const r = spawnSync(process.execPath, [SCRIPT, neu, old], { encoding: "utf8" });
    assert.equal(r.status, 0);
    const out = JSON.parse(r.stdout);
    assert.deepEqual(out.new, ["Book room"]);
    assert.deepEqual(out.duplicates.map((d) => d.item), ["Call the vendor.", "  book   ROOM!! "]);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("objects keep original and match on action title text", () => {
  const dir = mkdtempSync(join(tmpdir(), "dedupe-"));
  try {
    const neu = join(dir, "n.json");
    const old = join(dir, "e.json");
    const items = [{ action: "Send recap", owner: "A" }, { action: "Order chairs", owner: "B" }];
    writeFileSync(neu, JSON.stringify(items));
    writeFileSync(old, JSON.stringify([{ title: "send recap", id: 7 }]));
    const r = spawnSync(process.execPath, [SCRIPT, neu, old], { encoding: "utf8" });
    const out = JSON.parse(r.stdout);
    assert.deepEqual(out.new, [items[1]]);
    assert.deepEqual(out.duplicates[0].match, { title: "send recap", id: 7 });
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("help exits 0 and bad input exits 2", () => {
  assert.equal(spawnSync(process.execPath, [SCRIPT, "--help"], { encoding: "utf8" }).status, 0);
  assert.equal(spawnSync(process.execPath, [SCRIPT], { encoding: "utf8" }).status, 2);
  const dir = mkdtempSync(join(tmpdir(), "dedupe-"));
  try {
    const bad = join(dir, "x.json");
    writeFileSync(bad, "{}");
    assert.equal(spawnSync(process.execPath, [SCRIPT, bad, bad], { encoding: "utf8" }).status, 2);
    writeFileSync(bad, "not-json");
    assert.equal(spawnSync(process.execPath, [SCRIPT, bad, bad], { encoding: "utf8" }).status, 2);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test("non string object falls back to sorted json key", () => {
  const dir = mkdtempSync(join(tmpdir(), "dedupe-"));
  try {
    const neu = join(dir, "n.json");
    const old = join(dir, "e.json");
    writeFileSync(neu, JSON.stringify([{ z: 1, a: 2 }, { a: 2, z: 1 }]));
    writeFileSync(old, JSON.stringify([]));
    const r = spawnSync(process.execPath, [SCRIPT, neu, old], { encoding: "utf8" });
    const out = JSON.parse(r.stdout);
    assert.equal(out.new.length, 1);
    assert.equal(out.duplicates.length, 1);
  } finally {
    rmSync(dir, { recursive: true });
  }
});
