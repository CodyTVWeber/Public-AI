import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parseCaptureArgs, shotName } from "../lib/capture-args.mjs";
import { contrastRatio, flattenBackground, parseColor, requiredRatio } from "../lib/contrast.mjs";
import { findingsFrom, tally } from "../lib/findings.mjs";
import { loadPlaywright } from "../lib/optional-deps.mjs";
import { readSteps } from "../lib/steps.mjs";

const SCRIPTS = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(SCRIPTS, "ui-capture.mjs");
const MISSING = 4;
const URL = "https://example.test/pricing";
const FIXTURE = `<!doctype html><style>.low{color:#bbb}.wide{width:3000px;height:4px}</style>
<p class="low">Faint words</p><img src="missing.png" alt="gone"><div class="wide"></div><script>console.error("boom")</script>`;

const parse = (...extra) => parseCaptureArgs([URL, "--out", "shots", ...extra]);
const checks = (findings) => findings.map((item) => item.severity + " " + item.check);

function run(args, cwd) {
  const out = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", cwd });
  return { code: out.status, stdout: out.stdout, stderr: out.stderr };
}

test("defaults: mobile and desktop, light, chromium", () => {
  const args = parse();
  assert.deepEqual(args.viewports.map((v) => [v.name, v.width, v.height]), [["mobile", 390, 844], ["desktop", 1280, 800]]);
  assert.deepEqual([args.schemes, args.browser, args.mask, args.fullPage], [["light"], "chromium", [], false]);
});

test("wait-for parses", () => {
  assert.equal(parse("--wait-for", ".map").waitFor, ".map");
  assert.equal(parse().waitFor, null);
});

test("viewports, schemes, masks, and session parse", () => {
  const args = parse("--viewport", "800x600", "--viewport", "tablet", "--scheme", "both", "--mask", ".clock", "--storage-state", "s.json", "--full-page");
  assert.deepEqual(args.viewports.map((v) => v.width), [800, 820]);
  assert.deepEqual([args.schemes, args.mask, args.storageState, args.fullPage], [["light", "dark"], [".clock"], "s.json", true]);
});

test("bad args name the problem", () => {
  assert.match(parseCaptureArgs(["--out", "x"]).usage, /at least one URL/);
  assert.match(parseCaptureArgs(["example.test", "--out", "x"]).usage, /http/);
  assert.match(parseCaptureArgs([URL]).usage, /--out/);
  assert.match(parse("--viewport", "big").usage, /WxH/);
  assert.match(parse("--scheme", "sepia").usage, /light, dark, or both/);
  assert.match(parse("--browser", "lynx").usage, /chromium/);
  assert.match(parse("--settle", "soon").usage, /--settle/);
  assert.match(parse("--wat").usage, /unknown flag/);
  assert.match(parse("--mask").usage, /missing value/);
});

test("shot names pair verify and monitor captures", () => {
  assert.equal(shotName({ url: URL, viewport: { width: 390, height: 844 }, scheme: "dark" }), "example-test-pricing-390x844-dark.png");
});

test("contrast math follows WCAG", () => {
  assert.equal(contrastRatio(parseColor("rgb(0, 0, 0)"), parseColor("rgb(255, 255, 255)")), 21);
  assert.deepEqual(flattenBackground(["rgba(0, 0, 0, 0.5)", "rgb(255, 255, 255)"]), { r: 127.5, g: 127.5, b: 127.5, a: 1 });
  assert.equal(flattenBackground(["oklch(0.5 0.1 120)"]), null);
  assert.deepEqual([requiredRatio(16, "400"), requiredRatio(24, "400"), requiredRatio(19, "700")], [4.5, 3, 3]);
});

test("facts become findings with severities", () => {
  const findings = findingsFrom({
    navigation: { url: URL, status: 200 },
    console: [{ source: "console", text: "boom" }, { source: "console", text: "Failed to load resource: 404" }],
    requests: [{ url: "a.png", resourceType: "image", status: 404 }, { url: "/api", resourceType: "fetch", status: 409 }],
    images: [{ selector: "img", src: "a.png" }],
    overflow: { scrollWidth: 500, viewportWidth: 390 },
    clipped: [{ selector: "div.clip", text: "long" }],
    layoutShift: 0.3,
    text: [{ selector: "p", text: "Faint", color: "rgb(187, 187, 187)", background: [], fontSize: 16, fontWeight: "400" },
      { selector: "h1", text: "Hero", color: "rgb(0, 0, 0)", background: [], complexBackground: true, fontSize: 32 }],
    axe: [{ id: "label", impact: "serious", help: "Form elements must have labels", targets: ["input"] }],
  });
  assert.deepEqual(checks(findings), ["bug console-error", "bug failed-request", "suggestion failed-request", "bug broken-image",
    "bug horizontal-overflow", "suggestion clipped-text", "bug layout-shift", "bug contrast", "bug axe:label"]);
  assert.deepEqual(tally(findings), { bug: 7, suggestion: 2 });
});

test("navigation failure and small layout shift", () => {
  assert.deepEqual(checks(findingsFrom({ navigation: { url: URL, error: "net::ERR_NAME_NOT_RESOLVED" } })), ["bug navigation"]);
  assert.deepEqual(checks(findingsFrom({ navigation: { url: URL, status: 503 } })), ["bug navigation"]);
  assert.deepEqual(checks(findingsFrom({ layoutShift: 0.15 })), ["suggestion layout-shift"]);
  assert.deepEqual(findingsFrom({ layoutShift: 0.05 }), []);
});

test("missing Playwright prints the install hint and exits 4", async (t) => {
  const cwd = mkdtempSync(path.join(tmpdir(), "ui-capture-"));
  if (await loadPlaywright(cwd)) return t.skip("Playwright resolves from this script");
  const { code, stderr } = run([URL, "--out", path.join(cwd, "shots")], cwd);
  assert.equal(code, MISSING);
  assert.match(stderr, /npm install --save-dev playwright/);
});

test("browser capture finds the planted issues", async (t) => {
  if (!(await loadPlaywright(SCRIPTS))) return t.skip("Playwright not installed");
  const dir = mkdtempSync(path.join(tmpdir(), "ui-capture-"));
  writeFileSync(path.join(dir, "page.html"), FIXTURE);
  const channel = process.env.UI_CAPTURE_CHANNEL ? ["--channel", process.env.UI_CAPTURE_CHANNEL] : [];
  const { code, stdout } = run([pathToFileURL(path.join(dir, "page.html")).href, "--out", path.join(dir, "out"), "--viewport", "mobile", ...channel]);
  if (code === MISSING) return t.skip("browser not installed");
  assert.equal(code, 1);
  const found = new Set(checks(JSON.parse(stdout).captures[0].findings));
  for (const check of ["bug console-error", "bug broken-image", "bug horizontal-overflow", "bug contrast"]) assert.ok(found.has(check), check);
});

test("steps parse and bad steps are rejected", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "ui-steps-"));
  const write = (name, body) => writeFileSync(path.join(dir, name), JSON.stringify(body)) || path.join(dir, name);
  assert.equal(parse("--steps", "s.json").steps, "s.json");
  assert.deepEqual(readSteps(write("ok.json", [{ click: "a" }, { expect: "#b" }])).steps.length, 2);
  assert.match(readSteps(write("bad.json", [{ hover: "a" }])).error, /JSON array/);
  assert.match(readSteps(path.join(dir, "none.json")).error, /cannot read steps/);
  assert.deepEqual(checks(findingsFrom({ steps: [{ step: "click #x", error: "timeout" }] })), ["bug step"]);
});

test("Playwright resolves from the npx cache", async () => {
  const home = mkdtempSync(path.join(tmpdir(), "ui-home-"));
  const pkg = path.join(home, ".npm", "_npx", "abc", "node_modules", "playwright");
  mkdirSync(pkg, { recursive: true });
  writeFileSync(path.join(pkg, "package.json"), '{"name":"playwright","main":"index.js"}');
  writeFileSync(path.join(pkg, "index.js"), "module.exports = { chromium: { cached: true } };");
  const probe = `import { loadPlaywright } from ${JSON.stringify(pathToFileURL(path.join(SCRIPTS, "lib", "optional-deps.mjs")).href)};
    console.log(JSON.stringify((await loadPlaywright(${JSON.stringify(home)}))?.chromium ?? null));`;
  const out = spawnSync(process.execPath, ["--input-type=module", "-e", probe], { encoding: "utf8", cwd: home, env: { ...process.env, HOME: home } });
  assert.equal(out.stdout.trim(), '{"cached":true}');
});

test("browser steps click through navigation and flag a missing view", async (t) => {
  if (!(await loadPlaywright(SCRIPTS))) return t.skip("Playwright not installed");
  const dir = mkdtempSync(path.join(tmpdir(), "ui-capture-"));
  writeFileSync(path.join(dir, "nav.html"), '<!doctype html><button id="go" onclick="document.getElementById(\'two\').hidden=false">Next</button><p id="two" hidden>Two</p>');
  const stepsFile = (name, steps) => writeFileSync(path.join(dir, name), JSON.stringify(steps)) || path.join(dir, name);
  const page = pathToFileURL(path.join(dir, "nav.html")).href;
  const good = run([page, "--out", path.join(dir, "good"), "--viewport", "mobile", "--timeout", "3000", "--steps", stepsFile("good.json", [{ click: "#go" }, { expect: "#two" }])]);
  if (good.code === MISSING) return t.skip("browser not installed");
  assert.deepEqual(JSON.parse(good.stdout).captures[0].findings.filter((item) => item.check === "step"), []);
  const bad = run([page, "--out", path.join(dir, "bad"), "--viewport", "mobile", "--timeout", "1000", "--steps", stepsFile("bad.json", [{ expect: "#three" }])]);
  assert.equal(bad.code, 1);
  assert.ok(JSON.parse(bad.stdout).captures[0].findings.some((item) => item.check === "step"));
});
