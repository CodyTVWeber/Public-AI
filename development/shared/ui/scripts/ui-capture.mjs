#!/usr/bin/env node
import { mkdirSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BROWSERS, PRESETS, parseCaptureArgs, shotName } from "./lib/capture-args.mjs";
import { contrastFindings, findingsFrom, tally } from "./lib/findings.mjs";
import { PLAYWRIGHT_HINT, loadPlaywright, resolveAxe } from "./lib/optional-deps.mjs";
import { readSteps, runSteps } from "./lib/steps.mjs";
import { failed, said } from "./lib/console.mjs";
import { pageScript, probeClipped, probeImages, probeLayoutShift, probeOverflow, probeText } from "./lib/probes.mjs";

const USAGE = `Usage: ui-capture.mjs URL... --out DIR [--viewport WxH|${Object.keys(PRESETS).join("|")}]... [--scheme light|dark|both]
                     [--browser ${BROWSERS.join("|")}] [--channel chrome|msedge] [--storage-state FILE] [--mask SELECTOR]... [--wait-for SELECTOR] [--steps FILE] [--full-page]
                     [--settle MS] [--timeout MS] [-h|--help]
Renders each URL at each viewport and color scheme in a headless browser (Playwright, resolved from the
cwd project, then this script). Writes DIR/<slug>-<W>x<H>-<scheme>.png and DIR/report.json.
Default viewports: mobile 390x844 and desktop 1280x800. --channel uses an installed Chrome or Edge instead of a downloaded build. --storage-state is a read-only session file someone provided.
--steps FILE runs a JSON array of {click|fill|expect: selector[, value][, state]} after load, before the shot; a failing step is a bug finding and stops the list.
--mask hides dynamic regions (dates, ads) in the screenshot. --wait-for SELECTOR waits for that element before the shot (a map, a chart, async content); absent in time → navigation error, no image.
Checks per capture: navigation status, console errors, failed requests, broken images, horizontal overflow,
clipped text, cumulative layout shift, text contrast on solid backgrounds, axe-core when the project has it.
Findings: {severity: bug|suggestion, check, where, detail}. Contrast on images or gradients counts as unknown.
Prints the report JSON {ok, axe, captures[], totals}.
Exit: 0 no bug findings, 1 bug findings, 2 usage, 3 cannot write DIR, 4 Playwright or browser missing`;

const EXIT = { ok: 0, bugs: 1, usage: 2, precondition: 3, missing: 4 };
const HTTP_ERROR = 400;
const AXE_TARGETS = 3;
const here = path.dirname(fileURLToPath(import.meta.url));

export async function main(argv) {
  const args = parseCaptureArgs(argv);
  if (args.help) return said(USAGE, EXIT.ok);
  if (args.usage) return failed("ui-capture: " + args.usage + "\n" + USAGE, EXIT.usage);
  const steps = args.steps ? readSteps(args.steps) : { steps: [] };
  if (steps.error) return failed("ui-capture: " + steps.error, EXIT.usage);
  args.stepList = steps.steps;
  const playwright = await loadPlaywright(here);
  if (!playwright) return failed(PLAYWRIGHT_HINT, EXIT.missing);
  if (!makeDir(args.out)) return failed("ui-capture: cannot write " + args.out, EXIT.precondition);
  const browser = await launch(playwright, args);
  if (browser.error) return failed(browser.error, EXIT.missing);
  const report = await captureAll(browser, args);
  writeFileSync(path.join(args.out, "report.json"), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report));
  return report.ok ? EXIT.ok : EXIT.bugs;
}

async function captureAll(browser, args) {
  const axe = resolveAxe(here);
  const targets = args.urls.flatMap((url) => args.viewports.flatMap((viewport) => args.schemes.map((scheme) => ({ args, axe, url, viewport, scheme }))));
  const captures = await captureEach(browser, targets);
  const totals = tally(captures.flatMap((capture) => capture.findings));
  return { ok: totals.bug === 0, axe: axe ? "ran" : "absent", captures, totals };
}

async function captureEach(browser, targets) {
  const captures = [];
  try {
    for (const target of targets) captures.push(await captureOne(browser, target));
  } finally {
    await browser.close();
  }
  return captures;
}

async function captureOne(browser, target) {
  const { args, url, viewport, scheme } = target;
  const context = await browser.newContext({ viewport, colorScheme: scheme, storageState: args.storageState || undefined });
  const page = await context.newPage();
  const seen = listen(page);
  const navigation = await visit(page, { url, timeout: args.timeoutMs, waitFor: args.waitFor });
  const file = path.join(args.out, shotName({ url, viewport, scheme }));
  const stepFailures = navigation.error ? [] : await runSteps(page, args.stepList, args.timeoutMs);
  const facts = navigation.error ? {} : { ...(await inspect(page, { ...target, file })), steps: stepFailures };
  await context.close();
  const all = { ...facts, navigation, console: seen.console, requests: seen.requests };
  return {
    url, viewport: viewport.name, width: viewport.width, height: viewport.height, scheme,
    file: navigation.error ? null : file, findings: findingsFrom(all), contrastUnknown: contrastFindings(facts.text || []).unknown,
  };
}

async function inspect(page, target) {
  await page.waitForTimeout(target.args.settleMs);
  await page.screenshot({ path: target.file, fullPage: target.args.fullPage, mask: target.args.mask.map((selector) => page.locator(selector)) });
  return {
    text: await page.evaluate(pageScript(probeText)),
    images: await page.evaluate(pageScript(probeImages)),
    clipped: await page.evaluate(pageScript(probeClipped)),
    overflow: await page.evaluate(pageScript(probeOverflow)),
    layoutShift: await page.evaluate(pageScript(probeLayoutShift)),
    axe: target.axe ? await runAxe(page, target.axe) : [],
  };
}

function listen(page) {
  const seen = { console: [], requests: [] };
  page.on("console", (message) => message.type() === "error" && seen.console.push({ source: "console", text: message.text() }));
  page.on("pageerror", (error) => seen.console.push({ source: "pageerror", text: error.message }));
  page.on("requestfailed", (request) => seen.requests.push({ url: request.url(), resourceType: request.resourceType(), failure: request.failure()?.errorText || "failed" }));
  page.on("response", (response) => response.status() >= HTTP_ERROR && seen.requests.push(
    { url: response.url(), resourceType: response.request().resourceType(), status: response.status() }));
  return seen;
}

async function visit(page, { url, timeout, waitFor }) {
  try {
    const response = await page.goto(url, { waitUntil: "load", timeout });
    if (waitFor) await page.waitForSelector(waitFor, { state: "visible", timeout });
    return { url, status: response ? response.status() : null };
  } catch (err) {
    return { url, error: err.message.split("\n")[0] };
  }
}

async function runAxe(page, axePath) {
  try {
    await page.addScriptTag({ path: axePath });
    return await page.evaluate(`axe.run(document, { resultTypes: ["violations"] }).then((r) => r.violations.map((v) => ({
      id: v.id, impact: v.impact, help: v.help, targets: v.nodes.slice(0, ${AXE_TARGETS}).map((n) => n.target.join(" ")) })))`);
  } catch (err) {
    return [{ id: "unavailable", impact: "minor", help: "axe-core could not run: " + err.message.split("\n")[0], targets: [] }];
  }
}

async function launch(playwright, args) {
  const name = args.browser;
  const channels = args.channel ? [args.channel] : [null, ...(name === "chromium" ? ["chrome"] : [])];
  let failure = "";
  for (const channel of channels) {
    try {
      return await playwright[name].launch(channel ? { channel } : {});
    } catch (err) {
      failure = failure || err.message.split("\n")[0];
    }
  }
  return { error: "ui-capture: " + name + " did not launch. Run: npx playwright install " + name + "\n" + failure };
}

function makeDir(dir) {
  try {
    mkdirSync(dir, { recursive: true });
    return true;
  } catch {
    return false;
  }
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exitCode = await main(process.argv.slice(2));
}
