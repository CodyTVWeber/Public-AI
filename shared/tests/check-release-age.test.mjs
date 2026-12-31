import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { packagesFromLockfile } from "../supply-chain-lockfile.mjs";
import { defaultDeps, runReleaseAge } from "../check-release-age.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const FIX = join(ROOT, "shared", "tests", "fixtures", "supply-chain");
const DAY = 86_400_000;

function capture() {
  let out = "";
  let err = "";
  return {
    stdout: { write(text) { out += text; } },
    stderr: { write(text) { err += text; } },
    get out() { return out; },
    get err() { return err; },
  };
}

function fakeFetch(routes) {
  return async (url) => {
    const key = String(url);
    const hit = routes[key];
    if (!hit) throw new Error(`unexpected fetch ${key}`);
    if (hit.throw) throw hit.throw;
    return {
      status: hit.status ?? 200,
      text: hit.text || (async () => JSON.stringify(hit.body || {})),
    };
  };
}

async function run(opts) {
  const io = capture();
  const code = await runReleaseAge(defaultDeps({
    argv: opts.argv,
    cwd: opts.cwd,
    env: opts.env || {},
    stdout: io.stdout,
    stderr: io.stderr,
    fetchImpl: opts.fetchImpl,
    now: opts.now || (() => Date.parse("2026-06-01T00:00:00.000Z")),
    probe: opts.probe || (async () => ({ online: true })),
    lockfilesChanged: opts.lockfilesChanged || (() => ({ changed: false })),
  }));
  return { code, ...io };
}

function writeLock(cwd, versions) {
  writeFileSync(join(cwd, "package-lock.json"), lockPackages(versions));
  return cwd;
}

function writeSupplyChain(cwd, body) {
  mkdirSync(join(cwd, ".ai"), { recursive: true });
  writeFileSync(join(cwd, ".ai", "supply-chain.json"), JSON.stringify(body));
}

function lockPackages(versions) {
  const packages = { "": { name: "fixture", version: "1.0.0" } };
  for (const [name, version] of Object.entries(versions)) {
    packages[`node_modules/${name}`] = { version };
  }
  return JSON.stringify({ name: "fixture", version: "1.0.0", lockfileVersion: 3, packages });
}

test("lockfile v1 parses nested packages and skips local entries", () => {
  const list = packagesFromLockfile(readFileSync(join(FIX, "lock-v1.json"), "utf8"));
  const keys = list.map((pkg) => `${pkg.name}@${pkg.version}`).sort();
  assert.deepEqual(keys, ["inner@3.1.0", "left-pad@1.3.0", "nested@2.0.0"]);
});

test("lockfile v2 parses packages map and skips link and workspace", () => {
  const list = packagesFromLockfile(readFileSync(join(FIX, "lock-v2.json"), "utf8"));
  const keys = list.map((pkg) => `${pkg.name}@${pkg.version}`).sort();
  assert.deepEqual(keys, ["@scope/pkg@4.5.6", "left-pad@1.3.0"]);
});

test("lockfile v3 parses packages and skips file entries", () => {
  const list = packagesFromLockfile(readFileSync(join(FIX, "lock-v3.json"), "utf8"));
  assert.deepEqual(list, [{ name: "ms", version: "2.1.3" }]);
});

test("pass when every version is old enough", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-pass-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": {
        status: 200,
        body: { time: { "2.1.3": "2020-01-01T00:00:00.000Z" } },
      },
    }),
  });
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /0 violation/);
});

test("too-young version fails", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-young-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const now = Date.parse("2026-06-01T00:00:00.000Z");
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    now: () => now,
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": {
        status: 200,
        body: { time: { "2.1.3": new Date(now - DAY).toISOString() } },
      },
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.out, /ms@2\.1\.3 published/);
  assert.match(result.out, /1d < 3d/);
});

test("default first-party public-ai-sync skips age", async () => {
  const cwd = writeLock(mkdtempSync(join(tmpdir(), "release-age-fp-default-")), {
    "public-ai-sync": "9.9.9",
  });
  const now = Date.parse("2026-06-01T00:00:00.000Z");
  const seen = [];
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    now: () => now,
    fetchImpl: async (url) => {
      seen.push(String(url));
      throw new Error(`should not fetch ${url}`);
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.deepEqual(seen, []);
  assert.match(result.out, /0 violation/);
});

test("configured first-party name skips age", async () => {
  const cwd = writeLock(mkdtempSync(join(tmpdir(), "release-age-fp-name-")), {
    "acme-kit": "1.0.0",
  });
  writeSupplyChain(cwd, { first_party: ["acme-kit"] });
  const now = Date.parse("2026-06-01T00:00:00.000Z");
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    now: () => now,
    fetchImpl: async () => {
      throw new Error("should not fetch first-party");
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /0 violation/);
});

test("configured first-party scope skips age", async () => {
  const cwd = writeLock(mkdtempSync(join(tmpdir(), "release-age-fp-scope-")), {
    "@acme/kit": "2.0.0",
  });
  writeSupplyChain(cwd, { first_party: ["@acme/*"] });
  const now = Date.parse("2026-06-01T00:00:00.000Z");
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    now: () => now,
    fetchImpl: async () => {
      throw new Error("should not fetch scoped first-party");
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.match(result.out, /0 violation/);
});

test("non-exempt too-new package still fails beside first-party", async () => {
  const cwd = writeLock(mkdtempSync(join(tmpdir(), "release-age-fp-mix-")), {
    "public-ai-sync": "9.9.9",
    ms: "2.1.3",
  });
  const now = Date.parse("2026-06-01T00:00:00.000Z");
  const result = await run({
    cwd,
    argv: ["--days", "3"],
    now: () => now,
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": {
        status: 200,
        body: { time: { "2.1.3": new Date(now - DAY).toISOString() } },
      },
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.out, /ms@2\.1\.3 published/);
  assert.doesNotMatch(result.out, /public-ai-sync/);
});

test("missing publish time fails", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-missing-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": { status: 200, body: { time: {} } },
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /missing time\[2\.1\.3\]/);
});

test("HTTP 404 fails", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-404-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": { status: 404, body: {} },
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /HTTP 404/);
});

test("HTTP 500 fails", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-500-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    fetchImpl: fakeFetch({
      "https://registry.npmjs.org/ms": { status: 500, body: {} },
    }),
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /HTTP 500/);
});

test("offline with changed lockfile fails closed against base", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-off-base-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: ["--base", "origin/main"],
    probe: async () => ({ online: false }),
    lockfilesChanged: ({ base }) => {
      assert.equal(base, "origin/main");
      return { changed: true };
    },
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /fail closed/);
  assert.match(result.err, /origin\/main/);
});

test("offline with changed lockfile fails closed against HEAD~1", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-off-head-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    env: {},
    probe: async () => ({ online: false }),
    lockfilesChanged: ({ base }) => {
      assert.equal(base, "HEAD~1");
      return { changed: true };
    },
  });
  assert.equal(result.code, 1);
  assert.match(result.err, /HEAD~1/);
});

test("offline with GITHUB_BASE_REF uses origin ref", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-off-gh-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    env: { GITHUB_BASE_REF: "develop" },
    probe: async () => ({ online: false }),
    lockfilesChanged: ({ base }) => {
      assert.equal(base, "origin/develop");
      return { changed: false };
    },
  });
  assert.equal(result.code, 0);
  assert.match(result.out, /lockfiles unchanged; skipped/);
});

test("offline with no lockfile change skips with one line", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-off-skip-"));
  writeFileSync(join(cwd, "package-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  const result = await run({
    cwd,
    argv: [],
    probe: async () => ({ online: false }),
    lockfilesChanged: () => ({ changed: false }),
  });
  assert.equal(result.code, 0);
  assert.equal(result.out.trim(), "release-age: registry unreachable; lockfiles unchanged; skipped");
});

test("missing lockfile skips with one line", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-no-lock-"));
  const result = await run({
    cwd,
    argv: [],
    fetchImpl: fakeFetch({}),
  });
  assert.equal(result.code, 0);
  assert.equal(result.out.trim(), "release-age: no lockfile present; skipped");
});

test("config file plus CLI precedence", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "release-age-cfg-"));
  writeFileSync(join(cwd, "lock-from-config.json"), readFileSync(join(FIX, "lock-v3.json")));
  writeFileSync(join(cwd, "cli-lock.json"), readFileSync(join(FIX, "lock-v3.json")));
  mkdirSync(join(cwd, ".ai"), { recursive: true });
  writeFileSync(join(cwd, ".ai", "supply-chain.json"), readFileSync(join(FIX, "config.json")));
  const seen = [];
  const result = await run({
    cwd,
    argv: ["--lockfile", "cli-lock.json", "--days", "3"],
    fetchImpl: async (url) => {
      seen.push(String(url));
      return {
        status: 200,
        text: async () => JSON.stringify({ time: { "2.1.3": "2020-01-01T00:00:00.000Z" } }),
      };
    },
  });
  assert.equal(result.code, 0, result.err);
  assert.deepEqual(seen, ["https://example.test/registry/ms"]);
});

test("usage error exits 2", async () => {
  const result = await run({
    cwd: FIX,
    argv: ["--nope"],
    fetchImpl: fakeFetch({}),
  });
  assert.equal(result.code, 2);
  assert.match(result.err, /Usage:/);
});

test("help prints usage and exits 0", async () => {
  const result = await run({
    cwd: FIX,
    argv: ["--help"],
    fetchImpl: fakeFetch({}),
  });
  assert.equal(result.code, 0);
  assert.match(result.out, /Usage:/);
  assert.match(result.out, /first_party/);
});
