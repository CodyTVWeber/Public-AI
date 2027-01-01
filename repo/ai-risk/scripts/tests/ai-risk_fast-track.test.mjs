import assert from "node:assert/strict";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";
import {
  countChangePaths,
  evaluateFastTrack,
  runCli,
  trailerFor,
} from "../ai-risk_fast-track.mjs";
import { DEFAULT_STACK_PATHS } from "../../../../shared/stack-paths.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..", "..", "..");

test("eligible copy and config", async () => {
  const copy = await evaluateFastTrack({
    stack: DEFAULT_STACK_PATHS,
    tier: "low",
    lines: 2,
    files: ["locales/en.json"],
  });
  assert.equal(copy.eligible, true);
  assert.equal(copy.changePath, "fast");
  assert.equal(trailerFor(copy), "Change-Path: fast");

  const config = await evaluateFastTrack({
    stack: DEFAULT_STACK_PATHS,
    tier: "low",
    lines: 1,
    files: ["config/app.json"],
  });
  assert.equal(config.eligible, true);
});

test("line cap deny and allowlist misses", async () => {
  const over = await evaluateFastTrack({
    stack: DEFAULT_STACK_PATHS,
    tier: "low",
    lines: 99,
    files: ["locales/en.json"],
  });
  assert.equal(over.eligible, false);
  assert.equal(over.reasons.find((row) => row.check === "line_cap").ok, false);

  const source = await evaluateFastTrack({
    stack: DEFAULT_STACK_PATHS,
    tier: "low",
    lines: 1,
    files: ["src/app.ts"],
  });
  assert.equal(source.eligible, false);
  assert.equal(source.reasons.find((row) => row.check === "allowlist").ok, false);
});

test("denied surfaces", async () => {
  for (const path of [
    "package-lock.json",
    "db/migrations/001.sql",
    ".github/workflows/ci.yml",
    "AGENTS.md",
  ]) {
    const result = await evaluateFastTrack({
      stack: DEFAULT_STACK_PATHS,
      tier: "low",
      lines: 1,
      files: [path],
    });
    assert.equal(result.eligible, false, path);
    assert.equal(result.reasons.find((row) => row.check === "deny").ok, false, path);
  }
});

test("change path counts", () => {
  assert.deepEqual(
    countChangePaths(["feat: x\n\nChange-Path: fast\n", "fix: y\n\nChange-Path: full\n", "chore: z\n"]),
    { fast: 1, full: 1 },
  );
});

test("cli help and evaluate via argv", async () => {
  let helpOut = "";
  assert.equal(await runCli(["--help"], (text) => { helpOut += text; }), 0);
  assert.match(helpOut, /Usage:/);

  let runOut = "";
  assert.equal(
    await runCli(
      ["--root", ROOT, "--tier", "low", "--lines", "2", "--", "locales/en.json"],
      (text) => { runOut += text; },
    ),
    0,
  );
  const body = JSON.parse(runOut.trim().split("\n")[0]);
  assert.equal(body.eligible, true);
  assert.match(runOut, /Change-Path: fast/);

  let bare = "";
  assert.equal(await runCli(["docs/a.md"], (text) => { bare += text; }), 0);
  assert.match(bare, /Change-Path: full/);
});

test("loads stack from repo root when stack omitted", async () => {
  const result = await evaluateFastTrack({
    root: ROOT,
    tier: "low",
    lines: 1,
    files: ["docs/guide.md"],
  });
  assert.equal(result.maxLines, DEFAULT_STACK_PATHS.fastTrackMaxLines);
  assert.equal(result.eligible, true);
});

test("numberOr and empty files stay full without low tier", async () => {
  const result = await evaluateFastTrack({
    stack: { ...DEFAULT_STACK_PATHS, fastTrackMaxLines: "nope" },
    tier: "high",
    lines: 0,
    files: [],
  });
  assert.equal(result.maxLines, DEFAULT_STACK_PATHS.fastTrackMaxLines);
  assert.equal(result.eligible, false);
  assert.equal(result.reasons.find((row) => row.check === "tier").ok, false);
});
