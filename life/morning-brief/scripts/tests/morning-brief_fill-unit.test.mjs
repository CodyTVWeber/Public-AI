import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const FILL = join(dirname(fileURLToPath(import.meta.url)), "../morning-brief_fill-unit.mjs");
const SRC = `[Service]
WorkingDirectory={{WORKING_DIRECTORY}}
ExecStartPre={{EXEC_START_PRE}}
ExecStart={{EXEC_START}}
[Timer]
OnCalendar={{ON_CALENDAR}}
`;

function run(dir, cfg) {
  const src = join(dir, "in.service");
  const dest = join(dir, "out.service");
  const config = join(dir, "cfg.json");
  writeFileSync(src, SRC);
  writeFileSync(config, JSON.stringify(cfg));
  const r = spawnSync(process.execPath, [FILL, src, dest, config], { encoding: "utf8" });
  return { r, dest };
}

const FULL = {
  working_directory: "/tmp/brief",
  exec_start: "/bin/true",
  exec_start_pre: "/bin/true",
  on_calendar: "*-*-* 06:30:00",
};

describe("morning-brief_fill-unit", () => {
  test("fills required fields", () => {
    const dir = mkdtempSync(join(tmpdir(), "fill-"));
    try {
      const { r, dest } = run(dir, FULL);
      assert.equal(r.status, 0, r.stderr);
      const text = readFileSync(dest, "utf8");
      assert.match(text, /WorkingDirectory=\/tmp\/brief/);
      assert.match(text, /ExecStart=\/bin\/true/);
      assert.match(text, /ExecStartPre=\/bin\/true/);
      assert.match(text, /OnCalendar=\*-\*-\* 06:30:00/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("blank exec_start exits 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "fill-"));
    try {
      const { r } = run(dir, { ...FULL, exec_start: "  " });
      assert.equal(r.status, 1);
      assert.match(r.stderr, /working_directory|exec_start|on_calendar/);
      assert.equal(r.stderr.includes("at "), false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("omits ExecStartPre when unset", () => {
    const dir = mkdtempSync(join(tmpdir(), "fill-"));
    const cfg = { working_directory: "/tmp/brief", exec_start: "/bin/true", on_calendar: "*-*-* 06:30:00" };
    try {
      const { r, dest } = run(dir, cfg);
      assert.equal(r.status, 0, r.stderr);
      const text = readFileSync(dest, "utf8");
      assert.equal(text.includes("ExecStartPre"), false);
      assert.match(text, /ExecStart=\/bin\/true/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
