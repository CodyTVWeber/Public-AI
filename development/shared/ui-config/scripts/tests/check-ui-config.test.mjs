import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CRITIC_IDS,
  DEFAULT_CRITICS,
  resolveConfigPath,
  resolveCritics,
  validateConfig,
} from "../check-ui-config.mjs";

const SCRIPT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "check-ui-config.mjs");

const VALID = {
  app: { name: "demo", id: "demo-app" },
  vibe: "calm dense product UI",
  personality: "quiet expert",
  tokens: {
    palette: { ink: "#1a1a1a", paper: "#f7f4ef" },
    surfaces: { panel: "#fffdf8" },
    accent: "#0b6e4f",
    typography: { stack: "system-ui, sans-serif", scale: [14, 16, 20, 28] },
    radius: 8,
    elevation: { resting: "0 1px 2px rgb(0 0 0 / 0.08)" },
    motion: { fast: "150ms", base: "300ms" },
  },
  chrome: { nav: "top bar only", menus: "reuse existing drawer" },
  avoid: ["duplicate side nav", "bolted-on modal chrome"],
  overrides: { era_floor: "2020s", slop_ceiling: 3 },
};

function tree(files) {
  const root = mkdtempSync(path.join(tmpdir(), "ui-config-"));
  for (const [rel, body] of Object.entries(files)) {
    const full = path.join(root, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, typeof body === "string" ? body : JSON.stringify(body));
  }
  return root;
}

function run(args, cwd) {
  const out = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  const text = out.stdout.trim();
  return { code: out.status, stderr: out.stderr, json: text.startsWith("{") ? JSON.parse(text) : null, stdout: text };
}

test("valid config passes", () => {
  const root = tree({ ".ai/ui/config.json": VALID });
  const { code, json } = run(["--path", root]);
  assert.equal(code, 0);
  assert.equal(json.status, "valid");
  assert.equal(json.errors.length, 0);
});

test("missing required fields fail", () => {
  const root = tree({ ".ai/ui/config.json": { app: { name: "x" } } });
  const { code, json } = run(["--file", path.join(root, ".ai/ui/config.json")]);
  assert.equal(code, 1);
  assert.equal(json.status, "invalid");
  assert.match(json.errors.join("\n"), /vibe and\/or personality/);
  assert.match(json.errors.join("\n"), /tokens must be an object/);
  assert.match(json.errors.join("\n"), /chrome must be/);
  assert.match(json.errors.join("\n"), /avoid must be/);
});

test("bad types fail", () => {
  const bad = {
    app: { name: 1 },
    vibe: "",
    tokens: { typography: 1, radius: true, motion: null, palette: 2 },
    chrome: [],
    avoid: ["ok", 2],
    overrides: { era_floor: true },
  };
  const errors = validateConfig(bad).join("\n");
  assert.match(errors, /app\.name must be a non-empty string/);
  assert.match(errors, /vibe must be a non-empty string/);
  assert.match(errors, /tokens\.typography/);
  assert.match(errors, /tokens\.radius/);
  assert.match(errors, /tokens\.motion/);
  assert.match(errors, /palette, surfaces, and\/or accent/);
  assert.match(errors, /elevation or light/);
  assert.match(errors, /chrome must be/);
  assert.match(errors, /avoid must be/);
  assert.match(errors, /overrides\.era_floor/);
});

test("nearest-ancestor monorepo resolution prefers app over root", () => {
  const root = tree({
    ".ai/ui/config.json": { ...VALID, app: { name: "root-app" } },
    "apps/alpha/.ai/ui/config.json": { ...VALID, app: { name: "alpha" } },
    "apps/alpha/src/screen.tsx": "export {}",
    "apps/beta/src/screen.tsx": "export {}",
  });
  const alpha = resolveConfigPath(path.join(root, "apps/alpha/src/screen.tsx"));
  const beta = resolveConfigPath(path.join(root, "apps/beta/src/screen.tsx"));
  assert.match(alpha, /apps\/alpha\/\.ai\/ui\/config\.json$/);
  assert.match(beta, /\.ai\/ui\/config\.json$/);
  assert.doesNotMatch(beta, /apps\//);
  const { json } = run(["--path", path.join(root, "apps/alpha/src")]);
  assert.equal(json.status, "valid");
  assert.match(json.path, /apps\/alpha\/\.ai\/ui\/config\.json$/);
});

test("absent config is ok unless --require", () => {
  const root = tree({ "readme.txt": "x" });
  assert.equal(run(["--path", root]).code, 0);
  assert.equal(run(["--path", root]).json.status, "absent");
  const required = run(["--path", root, "--require"]);
  assert.equal(required.code, 1);
  assert.match(required.json.errors[0], /config not found/);
});

test("help and usage exit codes", () => {
  assert.equal(run(["--help"]).code, 0);
  assert.match(run(["--help"]).stdout, /Usage: check-ui-config/);
  assert.equal(run(["-h"]).code, 0);
  assert.equal(run(["--bogus"]).code, 2);
  assert.equal(run(["--path", path.join(tmpdir(), "ui-config-missing-root")]).code, 3);
  assert.equal(run(["--path", tmpdir(), "--file", path.join(tmpdir(), "x.json")]).code, 2);
});

test("critics absent defaults to era and anti-ai-slop", () => {
  assert.deepEqual(resolveCritics(VALID), DEFAULT_CRITICS);
  assert.deepEqual(DEFAULT_CRITICS, ["era", "anti-ai-slop"]);
  assert.equal(validateConfig(VALID).length, 0);
});

test("critics known ids pass and resolve", () => {
  const withCritics = { ...VALID, critics: ["era", "lovability", "motion", "peak-end"] };
  assert.equal(validateConfig(withCritics).length, 0);
  assert.deepEqual(resolveCritics(withCritics), ["era", "lovability", "motion", "peak-end"]);
  const root = tree({ ".ai/ui/config.json": withCritics });
  const { code, json } = run(["--file", path.join(root, ".ai/ui/config.json")]);
  assert.equal(code, 0);
  assert.equal(json.status, "valid");
});

test("critics rejects empty, unknown, duplicate, and bad types", () => {
  assert.match(validateConfig({ ...VALID, critics: [] }).join("\n"), /critics must be a non-empty string array/);
  assert.match(validateConfig({ ...VALID, critics: "era" }).join("\n"), /critics must be a non-empty string array/);
  assert.match(validateConfig({ ...VALID, critics: ["era", "nope"] }).join("\n"), /critics unknown id: nope/);
  assert.match(validateConfig({ ...VALID, critics: ["era", "era"] }).join("\n"), /critics duplicate id: era/);
  assert.match(validateConfig({ ...VALID, critics: ["era", 1] }).join("\n"), /critics entries must be non-empty strings/);
  for (const id of CRITIC_IDS) {
    assert.equal(validateConfig({ ...VALID, critics: [id] }).length, 0);
  }
});
