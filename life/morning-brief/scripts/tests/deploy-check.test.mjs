import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";

import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "../..");
const DEPLOY = join(ROOT, "deploy.sh");
const CHECK = join(ROOT, "check.sh");

function makeRepo(dir) {
  mkdirSync(join(dir, "systemd"), { recursive: true });
  writeFileSync(join(dir, "marker.txt"), "v1\n");
  writeFileSync(join(dir, "rest-day.json"), JSON.stringify({ weekdays: [0], allow_areas: [], allow_tags: [], override_tags: [], allow_keywords: [], deny_keywords: [] }));
  writeFileSync(join(dir, "systemd/morning-brief.service"), "[Service]\nWorkingDirectory={{WORKING_DIRECTORY}}\nExecStart={{EXEC_START}}\nExecStartPre={{EXEC_START_PRE}}\n");
  writeFileSync(join(dir, "systemd/morning-brief.timer"), "[Timer]\nOnCalendar={{ON_CALENDAR}}\nPersistent=true\n");
  git(dir, ["init", "-q"]);
  git(dir, ["config", "user.email", "dev"]);
  git(dir, ["config", "user.name", "Example"]);
  git(dir, ["add", "."]);
  git(dir, ["commit", "-qm", "one"]);
  return git(dir, ["rev-parse", "HEAD"]);
}

function git(dir, args) {
  const r = spawnSync("git", ["-C", dir, ...args], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
}

function spyBin(dir) {
  const bin = join(dir, "bin");
  mkdirSync(bin);
  const log = join(dir, "systemctl.log");
  writeFileSync(join(bin, "systemctl"), `#!/bin/sh\nprintf '%s\\n' "$*" >> "${log}"\n`);
  chmodSync(join(bin, "systemctl"), 0o755);
  return { bin, log };
}

function cfg(dir) {
  const path = join(dir, "config.json");
  writeFileSync(path, JSON.stringify({
    working_directory: join(dir, "deploy"),
    exec_start: "/bin/true",
    exec_start_pre: "/bin/true",
    on_calendar: "*-*-* 06:30:00",
  }));
  return path;
}

describe("deploy.sh", () => {
  test("copies pin SHA tree not later commit", () => {
    const dir = mkdtempSync(join(tmpdir(), "dep-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    const sha1 = makeRepo(repo);
    writeFileSync(join(repo, "marker.txt"), "v2\n");
    git(repo, ["add", "marker.txt"]);
    git(repo, ["commit", "-qm", "two"]);
    writeFileSync(join(dir, "pin"), `${sha1}\n`);
    const { bin } = spyBin(dir);
    const deployDir = join(dir, "deploy");
    const xdg = join(dir, "xdg");
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: xdg };
    const r = spawnSync("bash", [DEPLOY, "--pin", join(dir, "pin"), "--repo", repo, "--deploy", deployDir, "--config", cfg(dir)], { encoding: "utf8", env });
    try {
      assert.equal(r.status, 0, r.stderr);
      assert.equal(readFileSync(join(deployDir, "marker.txt"), "utf8"), "v1\n");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("copies a differing unit, daemon-reload, no start enable restart", () => {
    const dir = mkdtempSync(join(tmpdir(), "dep-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    const sha = makeRepo(repo);
    writeFileSync(join(dir, "pin"), `${sha}\n`);
    const { bin, log } = spyBin(dir);
    const xdg = join(dir, "xdg");
    mkdirSync(join(xdg, "systemd/user"), { recursive: true });
    writeFileSync(join(xdg, "systemd/user/morning-brief.service"), "OLD\n");
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: xdg };
    const r = spawnSync("bash", [DEPLOY, "--pin", join(dir, "pin"), "--repo", repo, "--deploy", join(dir, "deploy"), "--config", cfg(dir)], { encoding: "utf8", env });
    try {
      assert.equal(r.status, 0, r.stderr);
      const spy = readFileSync(log, "utf8");
      assert.match(spy, /--user daemon-reload/);
      assert.doesNotMatch(spy, /\bstart\b/);
      assert.doesNotMatch(spy, /\benable\b/);
      assert.doesNotMatch(spy, /\brestart\b/);
      const unit = readFileSync(join(xdg, "systemd/user/morning-brief.service"), "utf8");
      assert.match(unit, /WorkingDirectory=/);
      assert.doesNotMatch(unit, /\{\{/);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("without rsync keeps runtime calendar and pdf across deploy", () => {
    const dir = mkdtempSync(join(tmpdir(), "dep-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    const sha = makeRepo(repo);
    writeFileSync(join(dir, "pin"), `${sha}\n`);
    const { bin } = spyBin(dir);
    const hideRsync = join(dir, "hide-rsync.sh");
    writeFileSync(hideRsync, 'command() { if [ "$1" = "-v" ] && [ "$2" = "rsync" ]; then return 1; fi; builtin command "$@"; }\n');
    const xdg = join(dir, "xdg");
    const env = {
      ...process.env,
      PATH: `${bin}:${process.env.PATH}`,
      XDG_CONFIG_HOME: xdg,
      BASH_ENV: hideRsync,
    };
    const deployDir = join(dir, "deploy");
    const config = cfg(dir);
    const pin = join(dir, "pin");
    const first = spawnSync("bash", [DEPLOY, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config], { encoding: "utf8", env });
    assert.equal(first.status, 0, first.stderr);
    writeFileSync(join(deployDir, "calendar.json"), '{"title":"runtime"}\n');
    writeFileSync(join(deployDir, "out.pdf"), "%PDF\n");
    writeFileSync(join(deployDir, "stale.txt"), "gone\n");
    const second = spawnSync("bash", [DEPLOY, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config], { encoding: "utf8", env });
    try {
      assert.equal(second.status, 0, second.stderr);
      assert.equal(readFileSync(join(deployDir, "calendar.json"), "utf8"), '{"title":"runtime"}\n');
      assert.equal(readFileSync(join(deployDir, "out.pdf"), "utf8"), "%PDF\n");
      assert.equal(existsSync(join(deployDir, "stale.txt")), false);
      assert.equal(readFileSync(join(deployDir, "marker.txt"), "utf8"), "v1\n");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});

describe("check.sh", () => {
  test("planted file mismatch prints check: and exits 1", () => {
    const dir = mkdtempSync(join(tmpdir(), "chk-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    const sha = makeRepo(repo);
    writeFileSync(join(dir, "pin"), `${sha}\n`);
    const { bin } = spyBin(dir);
    const xdg = join(dir, "xdg");
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: xdg };
    const deployDir = join(dir, "deploy");
    const config = cfg(dir);
    const pin = join(dir, "pin");
    const rest = join(repo, "rest-day.json");
    spawnSync("bash", [DEPLOY, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config], { encoding: "utf8", env });
    writeFileSync(join(deployDir, "marker.txt"), "drift\n");
    const r = spawnSync("bash", [CHECK, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config, "--rest-day", rest], { encoding: "utf8", env });
    try {
      assert.equal(r.status, 1);
      assert.match(r.stderr, /^check: \S/);
      assert.equal(r.stderr.includes("at "), false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("runtime calendar.json and pdf do not fail check or get deleted", () => {
    const dir = mkdtempSync(join(tmpdir(), "chk-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    const sha = makeRepo(repo);
    writeFileSync(join(dir, "pin"), `${sha}\n`);
    const { bin } = spyBin(dir);
    const xdg = join(dir, "xdg");
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: xdg };
    const deployDir = join(dir, "deploy");
    const config = cfg(dir);
    const pin = join(dir, "pin");
    const rest = join(repo, "rest-day.json");
    spawnSync("bash", [DEPLOY, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config], { encoding: "utf8", env });
    writeFileSync(join(deployDir, "calendar.json"), '{"title":"runtime"}\n');
    writeFileSync(join(deployDir, "out.pdf"), "%PDF\n");
    const ok = spawnSync("bash", [CHECK, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config, "--rest-day", rest], { encoding: "utf8", env });
    spawnSync("bash", [DEPLOY, "--pin", pin, "--repo", repo, "--deploy", deployDir, "--config", config], { encoding: "utf8", env });
    try {
      assert.equal(ok.status, 0, ok.stderr);
      assert.equal(ok.stdout.trim(), "OK");
      assert.equal(readFileSync(join(deployDir, "calendar.json"), "utf8"), '{"title":"runtime"}\n');
      assert.equal(readFileSync(join(deployDir, "out.pdf"), "utf8"), "%PDF\n");
    } finally {
      rmSync(dir, { recursive: true });
    }
  });

  test("invalid pin JSON prints check: without a stack", () => {
    const dir = mkdtempSync(join(tmpdir(), "chk-"));
    const repo = join(dir, "repo");
    mkdirSync(repo);
    makeRepo(repo);
    writeFileSync(join(dir, "pin"), "{not json\n");
    const { bin } = spyBin(dir);
    const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, XDG_CONFIG_HOME: join(dir, "xdg") };
    mkdirSync(join(dir, "deploy"));
    const r = spawnSync("bash", [CHECK, "--pin", join(dir, "pin"), "--repo", repo, "--deploy", join(dir, "deploy"), "--config", cfg(dir), "--rest-day", join(repo, "rest-day.json")], { encoding: "utf8", env });
    try {
      assert.equal(r.status, 1);
      assert.match(r.stderr, /^check: \S/);
      assert.equal(r.stderr.includes("jq"), false);
    } finally {
      rmSync(dir, { recursive: true });
    }
  });
});
