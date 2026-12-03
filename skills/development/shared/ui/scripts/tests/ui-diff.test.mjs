import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FILTER, decodePng, encodePng } from "../lib/png.mjs";
import { diffImages, verdict } from "../lib/diff.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "ui-diff.mjs");
const RGBA = 4;
const SIDE = 10;
const WHITE = [255, 255, 255, 255];
const BLACK = [0, 0, 0, 255];
const RED = [255, 0, 0, 255];

function image({ width = SIDE, height = SIDE, color = WHITE, paint = 0 } = {}) {
  const data = new Uint8Array(width * height * RGBA);
  for (let p = 0; p < width * height; p += 1) data.set(p < paint ? BLACK : color, p * RGBA);
  return { width, height, data };
}

function gradient() {
  const data = new Uint8Array(SIDE * SIDE * RGBA).map((_, i) => (i * 7) % 256);
  return { width: SIDE, height: SIDE, data };
}

function pngFile(picture) {
  const file = path.join(mkdtempSync(path.join(tmpdir(), "ui-diff-")), "shot.png");
  writeFileSync(file, encodePng(picture));
  return file;
}

function run(args) {
  const out = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { code: out.status, json: out.stdout.trim().startsWith("{") ? JSON.parse(out.stdout) : null, stderr: out.stderr };
}

test("PNG round trip holds for every filter type", () => {
  for (const filter of Object.values(FILTER)) {
    const picture = gradient();
    assert.deepEqual(decodePng(encodePng(picture, filter)), picture);
  }
});

test("identical screenshots pass with ratio 0", () => {
  const file = pngFile(image());
  const { code, json } = run([file, file]);
  assert.equal(code, 0);
  assert.deepEqual([json.verdict, json.ratio, json.changed], ["pass", 0, 0]);
});

test("change under the threshold passes, over it fails", () => {
  const before = pngFile(image());
  const after = pngFile(image({ paint: 5 }));
  assert.equal(run([before, after, "--threshold", "0.1"]).code, 0);
  const { code, json } = run([before, after, "--threshold", "0.01"]);
  assert.equal(code, 1);
  assert.deepEqual([json.verdict, json.reason, json.ratio], ["fail", "ratio", 0.05]);
});

test("tolerance ignores small per-channel deltas", () => {
  const near = image({ color: [250, 250, 250, 255] });
  assert.equal(diffImages({ before: image(), after: near }).changed, 0);
  assert.equal(diffImages({ before: image(), after: near }, 2).changed, SIDE * SIDE);
});

test("diff PNG marks changed pixels red", () => {
  const out = path.join(mkdtempSync(path.join(tmpdir(), "ui-diff-")), "diff.png");
  run([pngFile(image()), pngFile(image({ paint: 1 })), "--out", out]);
  const diff = decodePng(readFileSync(out));
  assert.deepEqual([...diff.data.subarray(0, RGBA)], RED);
  assert.deepEqual([...diff.data.subarray(RGBA, RGBA * 2)], WHITE);
});

test("size mismatch fails with reason size", () => {
  const { code, json } = run([pngFile(image()), pngFile(image({ width: 5 }))]);
  assert.equal(code, 1);
  assert.equal(json.reason, "size");
  assert.deepEqual(verdict(diffImages({ before: image(), after: image({ height: 3 }) })), { verdict: "fail", reason: "size" });
});

test("unreadable PNG exits 3, bad args exit 2", () => {
  const notPng = path.join(mkdtempSync(path.join(tmpdir(), "ui-diff-")), "x.png");
  writeFileSync(notPng, "text");
  assert.equal(run([notPng, notPng]).code, 3);
  assert.equal(run([notPng]).code, 2);
  assert.equal(run([notPng, notPng, "--threshold", "2"]).code, 2);
  assert.equal(run([notPng, notPng, "--tolerance", "-1"]).code, 2);
  assert.equal(run(["--bogus"]).code, 2);
  assert.equal(run(["-h"]).code, 0);
});
