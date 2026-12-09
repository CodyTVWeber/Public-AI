import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { lpArgv, printPdf } from "../../print.mjs";

describe("lpArgv", () => {
  test("empty options match a bare destination", () => {
    assert.deepEqual(lpArgv({ printer: "example-printer", lp_options: [] }, "out.pdf"), ["-d", "example-printer", "out.pdf"]);
  });

  test("each option is one -o argument", () => {
    assert.deepEqual(
      lpArgv({ printer: "example-printer", lp_options: ["sides=two-sided-long-edge", "fit-to-page"] }, "out.pdf"),
      ["-d", "example-printer", "-o", "sides=two-sided-long-edge", "-o", "fit-to-page", "out.pdf"],
    );
  });

  test("missing options array is empty", () => {
    assert.deepEqual(lpArgv({ printer: "example-printer" }, "out.pdf"), ["-d", "example-printer", "out.pdf"]);
  });
});

describe("printPdf", () => {
  test("passes destination and -o flags to lp", () => {
    const dir = mkdtempSync(join(tmpdir(), "print-"));
    const log = join(dir, "lp-args");
    const priorPath = writeFakeLp(dir, log);
    const pdf = join(dir, "out.pdf");
    writeFileSync(pdf, "%PDF-1.4\n");
    try {
      printPdf(pdf, {
        printer: "example-printer",
        lp_options: ["sides=two-sided-long-edge", "fit-to-page"],
      });
      const args = readFileSync(log, "utf8");
      assert.match(args, /-d\nexample-printer/);
      assert.match(args, /-o\nsides=two-sided-long-edge/);
      assert.match(args, /-o\nfit-to-page/);
      assert.equal(args.trim().endsWith(pdf), true);
    } finally {
      process.env.PATH = priorPath;
      rmSync(dir, { recursive: true });
    }
  });

  test("reads identity.printer", () => {
    const dir = mkdtempSync(join(tmpdir(), "print-"));
    const log = join(dir, "lp-args");
    const priorPath = writeFakeLp(dir, log);
    const pdf = join(dir, "out.pdf");
    writeFileSync(pdf, "%PDF-1.4\n");
    try {
      printPdf(pdf, { identity: { printer: "example-printer" } });
      assert.match(readFileSync(log, "utf8"), /-d\nexample-printer/);
    } finally {
      process.env.PATH = priorPath;
      rmSync(dir, { recursive: true });
    }
  });
});

function writeFakeLp(dir, log) {
  const lp = join(dir, "lp");
  writeFileSync(lp, `#!/bin/sh\nprintf '%s\\n' "$@" > "${log}"\n`);
  chmodSync(lp, 0o755);
  const priorPath = process.env.PATH;
  process.env.PATH = `${dir}:${priorPath}`;
  return priorPath;
}
