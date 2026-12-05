#!/usr/bin/env node
import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { decodePng, encodePng } from "./lib/png.mjs";
import { DEFAULTS, diffImages, verdict } from "./lib/diff.mjs";

const USAGE = `Usage: ui-diff.mjs BEFORE.png AFTER.png [--threshold R] [--tolerance N] [--out DIFF.png] [-h|--help]
Compares two screenshots pixel by pixel. No browser needed.
  --threshold R   max changed-pixel ratio that still passes (default ${DEFAULTS.threshold})
  --tolerance N   max per-channel delta (0-255) that still counts as same (default ${DEFAULTS.tolerance})
  --out FILE      write a diff PNG: changed pixels red, the rest faded
Size mismatch fails with reason "size".
Prints JSON {verdict, reason, ratio, changed, total, width, height, threshold, tolerance, diff}.
Exit: 0 pass, 1 fail, 2 usage, 3 unreadable PNG`;

const EXIT = { pass: 0, fail: 1, usage: 2, unreadable: 3 };
const MAX_TOLERANCE = 255;
const FLAGS = { "--threshold": "threshold", "--tolerance": "tolerance", "--out": "out" };

export function main(argv) {
  const args = parseDiffArgs(argv);
  if (args.help) return said(USAGE, EXIT.pass);
  if (args.usage) return failed("ui-diff: " + args.usage + "\n" + USAGE, EXIT.usage);
  const images = readImages(args);
  if (images.error) return failed("ui-diff: " + images.error, EXIT.unreadable);
  const result = diffImages(images, args.tolerance);
  const outcome = verdict(result, args.threshold);
  if (args.out && result.image) writeFileSync(args.out, encodePng(result.image));
  console.log(JSON.stringify(report({ args, result, outcome })));
  return outcome.verdict === "pass" ? EXIT.pass : EXIT.fail;
}

export function parseDiffArgs(argv) {
  if (argv.includes("-h") || argv.includes("--help")) return { help: true };
  const args = { files: [], threshold: DEFAULTS.threshold, tolerance: DEFAULTS.tolerance, out: null };
  for (let i = 0; i < argv.length; i += 1) {
    const key = FLAGS[argv[i]];
    if (!key && argv[i].startsWith("-")) return { usage: "unknown flag " + argv[i] };
    if (!key) args.files.push(argv[i]);
    if (key && argv[i + 1] === undefined) return { usage: "missing value for " + argv[i] };
    if (key) args[key] = argv[++i];
  }
  return validated(args);
}

function validated(args) {
  if (args.files.length !== 2) return { usage: "need BEFORE.png and AFTER.png" };
  const threshold = Number(args.threshold);
  const tolerance = Number(args.tolerance);
  if (!(threshold >= 0 && threshold <= 1)) return { usage: "--threshold must be 0..1" };
  if (!Number.isInteger(tolerance) || tolerance < 0 || tolerance > MAX_TOLERANCE) return { usage: "--tolerance must be 0..255" };
  return { ...args, threshold, tolerance };
}

function readImages(args) {
  try {
    return { before: decodePng(readFileSync(args.files[0])), after: decodePng(readFileSync(args.files[1])) };
  } catch (err) {
    return { error: err.message };
  }
}

function report({ args, result, outcome }) {
  const { image, ...counts } = result;
  return { ...outcome, ...counts, threshold: args.threshold, tolerance: args.tolerance, diff: image && args.out ? args.out : null };
}

function said(text, code) {
  console.log(text);
  return code;
}

function failed(text, code) {
  console.error(text);
  return code;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === realpathSync(process.argv[1])) {
  process.exit(main(process.argv.slice(2)));
}
