import { test } from "node:test";
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { scanInlineMedia } from "../verify-change_inline-media.mjs";

const SCRIPT = join(dirname(fileURLToPath(import.meta.url)), "..", "verify-change_inline-media.mjs");

function run(args, body) {
  const dir = mkdtempSync(join(tmpdir(), "inline-"));
  const path = join(dir, "body.md");
  writeFileSync(path, body);
  return new Promise((resolve) => {
    execFile(process.execPath, [SCRIPT, path, ...args], (err, stdout, stderr) => {
      rmSync(dir, { recursive: true });
      resolve({ code: err ? err.code : 0, stdout, stderr });
    });
  });
}

test("gitlab uploads count as image and video", () => {
  const body = "![before](/uploads/ab/before.png) ![after](/uploads/ab/after.png) ![clip](/uploads/ab/clip.mp4)";
  const scan = scanInlineMedia(body);
  assert.equal(scan.image, 2);
  assert.equal(scan.video, 1);
  assert.deepEqual(scan.missing, []);
});

test("github raw and user-attachments count", () => {
  const body = [
    "![after](https://github.com/acme/app/raw/gh-evidence/misc/ab.png)",
    "![flow](https://github.com/user-attachments/assets/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee)",
  ].join("\n");
  const scan = scanInlineMedia(body);
  assert.equal(scan.image, 2);
  assert.equal(scan.video, 1);
  assert.deepEqual(scan.missing, []);
});

test("local artifact paths fail", () => {
  const scan = scanInlineMedia("![x](/opt/cursor/artifacts/shot.png)");
  assert.equal(scan.image, 0);
  assert.ok(scan.missing.includes("proof:media_local"));
});

test("cursor host fails", () => {
  const scan = scanInlineMedia("![x](https://cursor.com/agents/abc/artifacts/shot.png)");
  assert.ok(scan.missing.includes("proof:media_artifact"));
});

test("bare link is not inline", () => {
  const scan = scanInlineMedia("[clip](https://github.com/acme/app/raw/gh-evidence/misc/clip.mp4)");
  assert.equal(scan.video, 0);
  assert.deepEqual(scan.missing, []);
});

test("external image is not hosted", () => {
  const scan = scanInlineMedia("![x](https://example.test/shot.png)");
  assert.ok(scan.missing.includes("proof:media_not_hosted"));
});

test("cli require-image", async () => {
  const r = await run(["--require-image"], "## Proof\n\nno media\n");
  assert.equal(r.code, 1);
  assert.ok(JSON.parse(r.stdout).missing.includes("proof:image"));
});

test("cli gitlab body ok", async () => {
  const r = await run([], "![a](/uploads/aa/a.png)\n");
  assert.equal(r.code, 0, r.stderr);
  assert.equal(JSON.parse(r.stdout).ok, true);
});

test("cli usage", async () => {
  const r = await new Promise((resolve) => {
    execFile(process.execPath, [SCRIPT], (err, stdout) => {
      resolve({ code: err ? err.code : 0, stdout });
    });
  });
  assert.equal(r.code, 2);
});
