import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { renderBrief } from "../../render.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const BRIEF = join(HERE, "../../brief.mjs");
const MODEL = join(HERE, "../../fixtures/styled-model.json");

describe("renderBrief", () => {
  test("default renderer stays Helvetica", () => {
    const dir = mkdtempSync(join(tmpdir(), "plain-"));
    const out = join(dir, "out.pdf");
    try {
      renderBrief(out, {
        date: "2026-12-10",
        weather: { summary: "46 F Sunny" },
        events: [],
        todos: [{ id: "a", text: "Water the garden" }],
      });
      const body = readFileSync(out, "latin1");
      assert.match(body, /Helvetica/);
      assert.match(body, /Water the garden/);
      assert.doesNotMatch(body, /Atkinson/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("styled rejects an invalid model before spawn", () => {
    const dir = mkdtempSync(join(tmpdir(), "bad-"));
    try {
      assert.throws(
        () => renderBrief(join(dir, "out.pdf"), { renderer: "styled", date: "10" }),
        /styled: invalid model/,
      );
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("brief.mjs --renderer", () => {
  test("omitted renderer stays Helvetica on fixture source", () => {
    const dir = mkdtempSync(join(tmpdir(), "cli-plain-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [BRIEF, "--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(out, "latin1"), /Helvetica/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("--model uses the file renderer", () => {
    const dir = mkdtempSync(join(tmpdir(), "cli-model-"));
    const out = join(dir, "out.pdf");
    const py = writeFakePython(dir);
    try {
      const r = spawnSync(process.execPath, [BRIEF, "--model", MODEL, "--no-print", "--out", out], {
        env: { ...process.env, MORNING_BRIEF_PYTHON: py },
      });
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(out, "latin1"), /%PDF-1.4/);
      const sent = JSON.parse(readFileSync(join(dir, "stdin.json"), "utf8"));
      assert.equal(sent.date, "2026-12-10");
      assert.equal(sent.todos[0].day_tag, "Today");
      assert.equal(sent.todos[0].suggested_time, "morning");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("styled fixture PDF embeds Atkinson when reportlab is present", (t) => {
    const py = process.env.MORNING_BRIEF_PYTHON || "python3";
    const probe = spawnSync(py, ["-c", "from reportlab.pdfgen import canvas"]);
    if (probe.status !== 0) {
      t.skip("SKIP reportlab: python with reportlab is missing");
      return;
    }
    const dir = mkdtempSync(join(tmpdir(), "cli-real-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [BRIEF, "--model", MODEL, "--no-print", "--out", out], {
        env: { ...process.env, MORNING_BRIEF_PYTHON: py },
      });
      assert.equal(r.status, 0, r.stderr);
      const body = readFileSync(out, "latin1");
      assert.match(body, /%PDF-1/);
      assert.match(body, /Atkinson/);
      const text = spawnSync("pdftotext", ["-layout", out, "-"], { encoding: "utf8" });
      if (text.status !== 0) {
        t.skip("SKIP pdftotext: poppler is missing");
        return;
      }
      assert.match(text.stdout, /morning/);
      assert.match(text.stdout, /afternoon/);
      assert.match(text.stdout, /midday/);
      assert.match(text.stdout, /evening/);
      assert.match(text.stdout, /anytime/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("unknown --renderer is usage", () => {
    const dir = mkdtempSync(join(tmpdir(), "cli-bad-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [BRIEF, "--renderer", "html", "--no-print", "--out", out]);
      assert.equal(r.status, 2);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

function writeFakePython(dir) {
  const py = join(dir, "python");
  writeFileSync(py, `#!/usr/bin/env python3
import json, sys
from pathlib import Path
args = sys.argv[1:]
if args and args[0] == "-c":
    raise SystemExit(0)
out = args[args.index("--out") + 1]
model = json.load(sys.stdin)
Path(out).write_bytes(b"%PDF-1.4\\n" + model["date"].encode() + b"\\n")
Path(__file__).with_name("stdin.json").write_text(json.dumps(model))
`);
  chmodSync(py, 0o755);
  return py;
}
