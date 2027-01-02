import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import {
  failSafeGlobsFromStack,
  parseSuitesConfig,
  selectSuites,
} from "../select-suites_lib.mjs";
import { main } from "../select-suites.mjs";
import { DEFAULT_STACK_PATHS } from "../stack-paths.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLI = join(ROOT, "shared", "select-suites.mjs");

const SAMPLE = parseSuitesConfig(JSON.stringify({
  suites: [
    { id: "ui", paths: ["src/ui/**", "src/components/**"] },
    { id: "db", paths: ["db/**", "**/migrations/**"] },
    { id: "edge", paths: ["edge-functions/**"] },
  ],
}));

describe("selectSuites", () => {
  test("ui path selects only ui", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["src/ui/button.tsx"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, false);
    assert.deepEqual(report.suites, ["ui"]);
  });

  test("db and edge paths select both", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["db/schema.sql", "edge-functions/hello/index.ts"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, false, report.reason);
    assert.deepEqual(report.suites, ["db", "edge"]);
  });

  test("migrations tree path selects db and does not fail-safe", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["app/migrations/notes.sql"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, false, report.reason);
    assert.deepEqual(report.suites, ["db"]);
  });

  test("unmapped path forces full", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["src/ui/button.tsx", "scripts/deploy.sh"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, true);
    assert.equal(report.reason, "unmapped path");
    assert.deepEqual(report.suites, ["db", "edge", "ui"]);
  });

  test("lockfile forces full", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["package-lock.json"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, true);
    assert.equal(report.reason, "fail-safe path");
  });

  test("shared config forces full", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: [".ai/suites.json"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, true);
    assert.equal(report.reason, "fail-safe path");
  });

  test("ci workflow forces full", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: [".github/workflows/ci.yml"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: false,
    });
    assert.equal(report.full, true);
    assert.equal(report.reason, "fail-safe path");
  });

  test("force full ignores path matches", () => {
    const report = selectSuites({
      suites: SAMPLE,
      changed: ["src/ui/button.tsx"],
      failSafeGlobs: failSafeGlobsFromStack(DEFAULT_STACK_PATHS),
      forceFull: true,
    });
    assert.equal(report.full, true);
    assert.equal(report.reason, "force full");
  });
});

describe("parseSuitesConfig", () => {
  test("rejects missing suites", () => {
    assert.throws(() => parseSuitesConfig("{}"), /suites\[\]/);
  });

  test("rejects suite without paths", () => {
    assert.throws(
      () => parseSuitesConfig(JSON.stringify({ suites: [{ id: "ui", paths: [] }] })),
      /paths\[\]/,
    );
  });
});

describe("cli", () => {
  test("help exits 0", () => {
    const out = spawnSync(process.execPath, [CLI, "--help"], { encoding: "utf8" });
    assert.equal(out.status, 0);
    assert.match(out.stdout, /Usage:/);
  });

  test("usage without paths exits 2", () => {
    const out = spawnSync(process.execPath, [CLI], { encoding: "utf8" });
    assert.equal(out.status, 2);
  });

  test("prints selected suite ids", () => {
    const dir = fixtureRoot();
    const io = captureIo(dir);
    const code = main(["--root", dir, "src/ui/button.tsx"], io);
    assert.equal(code, 0, io.err);
    assert.equal(io.out.trim(), "ui");
  });

  test("prints full for unmapped path", () => {
    const dir = fixtureRoot();
    const io = captureIo(dir);
    const code = main(["--root", dir, "orphan.txt"], io);
    assert.equal(code, 0, io.err);
    assert.equal(io.out.trim(), "full");
  });

  test("--full prints full", () => {
    const dir = fixtureRoot();
    const io = captureIo(dir);
    const code = main(["--root", dir, "--full"], io);
    assert.equal(code, 0, io.err);
    assert.equal(io.out.trim(), "full");
  });

  test("--json reports selected suites", () => {
    const dir = fixtureRoot();
    const io = captureIo(dir);
    const code = main(["--root", dir, "--json", "db/schema.sql"], io);
    assert.equal(code, 0, io.err);
    const report = JSON.parse(io.out);
    assert.equal(report.full, false);
    assert.deepEqual(report.suites, ["db"]);
  });
});

function fixtureRoot() {
  const dir = mkdtempSync(join(tmpdir(), "select-suites-"));
  mkdirSync(join(dir, ".ai"), { recursive: true });
  writeFileSync(join(dir, ".ai", "suites.json"), JSON.stringify({
    suites: [
      { id: "ui", paths: ["src/ui/**"] },
      { id: "db", paths: ["db/**"] },
      { id: "edge", paths: ["edge-functions/**"] },
    ],
  }));
  return dir;
}

function captureIo(cwd) {
  let out = "";
  let err = "";
  return {
    cwd: () => cwd,
    stdout: { write(text) { out += text; } },
    stderr: { write(text) { err += text; } },
    readStdin: () => "",
    get out() { return out; },
    get err() { return err; },
  };
}
