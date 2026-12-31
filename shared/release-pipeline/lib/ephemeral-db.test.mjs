import assert from "node:assert/strict";
import { chmodSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { startEphemeral, stopEphemeral } from "./ephemeral-db.mjs";

test("empty image fails", () => {
  const started = startEphemeral(process.cwd(), "");
  assert.equal(started.ok, false);
});

test("start and stop call docker", () => {
  const root = mkdtempSync(join(tmpdir(), "rp-docker-"));
  const bin = join(root, "docker");
  writeFileSync(bin, "#!/usr/bin/env bash\necho \"$@\" >> \"$(dirname \"$0\")/log\"\nexit 0\n");
  chmodSync(bin, 0o755);
  const envPath = `${root}:${process.env.PATH}`;
  const previous = process.env.PATH;
  process.env.PATH = envPath;
  try {
    const started = startEphemeral(root, "postgres");
    assert.equal(started.ok, true);
    stopEphemeral(root);
  } finally {
    process.env.PATH = previous;
  }
});
