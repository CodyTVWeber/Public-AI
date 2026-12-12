import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const BRIEF = join(HERE, "../../brief.mjs");
const EMPTY = join(HERE, "../../fixtures/rest-day-empty.json");
const FILLED = join(HERE, "../../fixtures/rest-day-filled.json");

function run(args, env = {}) {
  return spawnSync(process.execPath, [BRIEF, ...args], { encoding: "utf8", env: { ...process.env, ...env } });
}

describe("brief.mjs", () => {
  test("fixture source writes a PDF with --no-print", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(existsSync(out), true);
      const body = readFileSync(out, "latin1");
      assert.match(body, /%PDF-1.4/);
      assert.match(body, /morning Water the garden/);
      assert.match(body, /anytime Send invoice/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("absent printer without --no-print is nonzero", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--out", out, "--date", "2026-12-06"]);
      assert.notEqual(r.status, 0);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("identity.printer prints with lp -o options", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    const cfg = join(dir, "cfg.json");
    const log = join(dir, "lp-args");
    writeFileSync(cfg, JSON.stringify({
      identity: { printer: "example-printer" },
      print: { options: ["sides=two-sided-long-edge", "fit-to-page"] },
    }));
    const env = fakeLpEnv(dir, log);
    try {
      const r = run(["--source", "fixture", "--out", out, "--date", "2026-12-06", "--config", cfg], env);
      assert.equal(r.status, 0, r.stderr);
      const args = readFileSync(log, "utf8");
      assert.match(args, /-d\nexample-printer/);
      assert.match(args, /-o\nsides=two-sided-long-edge/);
      assert.match(args, /-o\nfit-to-page/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("adapter source writes fixture adapter todos", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    const adapter = join(HERE, "../../fixtures/todos-adapter.mjs");
    try {
      const r = run(["--source", "adapter", "--adapter", adapter, "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(out, "latin1"), /Water the garden/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("config todos.adapter without --adapter", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    const cfg = join(dir, "cfg.json");
    writeFileSync(cfg, JSON.stringify({ todos: { adapter: join(HERE, "../../fixtures/todos-adapter.mjs") } }));
    try {
      const r = run(["--source", "adapter", "--config", cfg, "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(out, "latin1"), /Water the garden/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("adapter source without a path is nonzero", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "adapter", "--no-print", "--out", out, "--date", "2026-12-06"]);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /todos: missing adapter path/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("empty rest-day profile matches no profile", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const a = join(dir, "a.pdf");
    const b = join(dir, "b.pdf");
    try {
      const none = run(["--source", "fixture", "--no-print", "--out", a, "--date", "2026-12-06"]);
      const empty = run(["--source", "fixture", "--no-print", "--out", b, "--date", "2026-12-06", "--rest-day", EMPTY]);
      assert.equal(none.status, 0, none.stderr);
      assert.equal(empty.status, 0, empty.stderr);
      const left = readFileSync(a, "latin1");
      const right = readFileSync(b, "latin1");
      assert.match(left, /Water the garden/);
      assert.match(left, /Send invoice/);
      assert.match(right, /Water the garden/);
      assert.match(right, /Send invoice/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("omitting --hide hides nothing", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-09"]);
      assert.equal(r.status, 0, r.stderr);
      assert.match(readFileSync(out, "latin1"), /15:00 Team standup/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("bad config JSON exits 1 without the file body", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const cfg = join(dir, "cfg.json");
    const out = join(dir, "out.pdf");
    writeFileSync(cfg, "{not json SECRET_BODY");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--config", cfg]);
      assert.equal(r.status, 1);
      assert.match(r.stderr, /brief: config is not JSON/);
      assert.equal(r.stderr.includes("SECRET_BODY"), false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("missing config file still writes a PDF", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06", "--config", join(dir, "missing.json")]);
      assert.equal(r.status, 0, r.stderr);
      assert.equal(existsSync(out), true);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("missing calendar.json notes unavailable and still writes", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06", "--calendar", join(dir, "no-cal.json")]);
      assert.equal(r.status, 0, r.stderr);
      const body = readFileSync(out, "latin1");
      assert.match(body, /Calendar unavailable/);
      assert.match(body, /%PDF-1.4/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("filled rest-day keeps garden and drops invoice", () => {
    const dir = mkdtempSync(join(tmpdir(), "brief-"));
    const out = join(dir, "out.pdf");
    try {
      const r = run(["--source", "fixture", "--no-print", "--out", out, "--date", "2026-12-06", "--rest-day", FILLED]);
      assert.equal(r.status, 0, r.stderr);
      const body = readFileSync(out, "latin1");
      assert.match(body, /Water the garden/);
      assert.doesNotMatch(body, /Send invoice/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

function fakeLpEnv(dir, log) {
  const lp = join(dir, "lp");
  writeFileSync(lp, `#!/bin/sh\nprintf '%s\\n' "$@" > "${log}"\n`);
  chmodSync(lp, 0o755);
  return { PATH: `${dir}:${process.env.PATH}` };
}
