import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildQueue } from "../../morning-brief_queue.mjs";
import { buildLedgerPdf, renderLedgerPng, writeLedgerPdf } from "../../morning-brief_ledger-pdf.mjs";

const PACK = join(dirname(fileURLToPath(import.meta.url)), "../..");
const QUEUE = join(PACK, "morning-brief_queue-cli.mjs");
const TODOS = JSON.parse(readFileSync(join(PACK, "fixtures/morning-brief_queue.json"), "utf8"));
const CONFIG = JSON.parse(readFileSync(join(PACK, "fixtures/morning-brief_queue-config.json"), "utf8"));
const TODAY = "2026-12-12";
const PDF_MAGIC = /%PDF-1\.4/;

function pageCount(data) {
  return (String(data).match(/\/Type\s*\/Page(?![\w])/g) || []).length;
}

function sampleQueue() {
  return buildQueue(TODOS, CONFIG, TODAY);
}

describe("buildLedgerPdf", () => {
  test("writes one US Letter page", () => {
    const { bytes, layout } = buildLedgerPdf(sampleQueue());
    assert.match(bytes, PDF_MAGIC);
    assert.match(bytes, /\/MediaBox \[0 0 612 792\]/);
    assert.equal(pageCount(bytes), 1);
    assert.equal(typeof layout.y, "number");
    assert.equal(typeof layout.clearance, "number");
    assert.equal(layout.overflow, false);
    assert.ok(layout.clearance > 0);
  });

  test("embeds title subtitle sections chips and footer", () => {
    const { bytes } = buildLedgerPdf(sampleQueue());
    assert.match(bytes, /\(Work queue\)/);
    assert.match(bytes, /\(include_tags=work/);
    assert.match(bytes, /\(01 {2}PROJECT A\)/);
    assert.match(bytes, /\(02 {2}PROJECT B\)/);
    assert.match(bytes, /\(03 {2}OPERATIONS\)/);
    assert.match(bytes, /\(OVERDUE\)/);
    assert.match(bytes, /\(TODAY\)/);
    assert.match(bytes, /\(THIS WK\)/);
    assert.match(bytes, /\(LATER\)/);
    assert.match(bytes, /\(Project A · Project B · Operations\)/);
    assert.match(bytes, /\(SAT 12\/12\/2026\)/);
  });

  test("pdftotext reads labels when poppler is present", (t) => {
    const dir = mkdtempSync(join(tmpdir(), "ledger-"));
    const out = join(dir, "out.pdf");
    try {
      writeLedgerPdf(out, sampleQueue());
      const text = spawnSync("pdftotext", ["-layout", out, "-"], { encoding: "utf8" });
      if (text.status !== 0) {
        t.skip("SKIP pdftotext: poppler is missing");
        return;
      }
      assert.match(text.stdout, /Work queue/);
      assert.match(text.stdout, /PROJECT A/);
      assert.match(text.stdout, /OVERDUE/);
      assert.match(text.stdout, /Catch-all work/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("overflow is true when rows cannot fit", () => {
    const items = Array.from({ length: 80 }, (_, i) => ({
      id: String(i),
      text: `Operations row ${i}`,
      tags: ["work"],
      urgency: "later",
      urgency_label: "LATER",
      due_text: "12/20",
    }));
    const queue = {
      title: "Work queue",
      subtitle: "overflow",
      footer: "Ops board",
      date_label: "SAT 12/12/2026",
      counts: { overdue: 0, today: 0, week: 0, later: 80 },
      sections: [{ id: "ops", name: "Operations", source: "Ops board", items }],
    };
    const { layout } = buildLedgerPdf(queue);
    assert.equal(layout.overflow, true);
  });
});

describe("renderLedgerPng", () => {
  test("writes a png when pdftoppm exists", (t) => {
    const probe = spawnSync("pdftoppm", ["-v"], { encoding: "utf8" });
    if (probe.status !== 0 && probe.status !== 99) {
      if (probe.error?.code === "ENOENT") {
        t.skip("SKIP pdftoppm: poppler is missing");
        return;
      }
    }
    const dir = mkdtempSync(join(tmpdir(), "ledger-png-"));
    const pdf = join(dir, "out.pdf");
    const base = join(dir, "out");
    try {
      writeLedgerPdf(pdf, sampleQueue());
      const got = renderLedgerPng(pdf, base);
      assert.equal(got.ok, true, got.reason);
      assert.equal(existsSync(`${base}.png`), true);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("names a missing pdftoppm", () => {
    const prev = process.env.PATH;
    process.env.PATH = "";
    try {
      const got = renderLedgerPng("/no.pdf", "/tmp/none");
      assert.equal(got.ok, false);
      assert.match(got.reason, /pdftoppm not found/);
    } finally {
      process.env.PATH = prev;
    }
  });
});

describe("morning-brief_queue CLI", () => {
  test("writes a pdf and prints layout", () => {
    const dir = mkdtempSync(join(tmpdir(), "queue-cli-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [
        QUEUE,
        "--in", join(PACK, "fixtures/morning-brief_queue.json"),
        "--config", join(PACK, "fixtures/morning-brief_queue-config.json"),
        "--date", TODAY,
        "--out", out,
      ], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(existsSync(out), true);
      assert.match(r.stdout, /y=/);
      assert.match(r.stdout, /clearance=/);
      assert.match(r.stdout, /overflow=false/);
      assert.match(readFileSync(out, "latin1"), PDF_MAGIC);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("json flag prints counts", () => {
    const dir = mkdtempSync(join(tmpdir(), "queue-json-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [
        QUEUE,
        "--in", join(PACK, "fixtures/morning-brief_queue.json"),
        "--config", join(PACK, "fixtures/morning-brief_queue-config.json"),
        "--date", TODAY,
        "--out", out,
        "--json",
      ], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      const body = JSON.parse(r.stdout);
      assert.equal(body.queue.title, "Work queue");
      assert.deepEqual(body.queue.counts, { overdue: 1, today: 2, week: 2, later: 2 });
      assert.equal(body.layout.overflow, false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("png flag writes a preview when pdftoppm exists", (t) => {
    const probe = spawnSync("pdftoppm", ["-v"]);
    if (probe.error?.code === "ENOENT") {
      t.skip("SKIP pdftoppm: poppler is missing");
      return;
    }
    const dir = mkdtempSync(join(tmpdir(), "queue-png-"));
    const out = join(dir, "out.pdf");
    try {
      const r = spawnSync(process.execPath, [
        QUEUE,
        "--in", join(PACK, "fixtures/morning-brief_queue.json"),
        "--config", join(PACK, "fixtures/morning-brief_queue-config.json"),
        "--date", TODAY,
        "--out", out,
        "--png",
      ], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      assert.equal(existsSync(join(dir, "out.png")), true);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("missing out is usage", () => {
    const r = spawnSync(process.execPath, [QUEUE, "--in", "a.json", "--config", "b.json"], { encoding: "utf8" });
    assert.equal(r.status, 2);
  });
});
