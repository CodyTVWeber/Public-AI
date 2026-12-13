#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
const USAGE = [
  "Usage: node estimate-calibrate.mjs --id <chunk> --scope <text|file> --core <file> [options]",
  "  --id <chunk>          chunk or item id being estimated",
  "  --scope <text|file>   scope text, or a path to a text file",
  "  --core <file>         JSON manifest or text manifest of core capabilities and anchors",
  "  --scale <n>           multiplier from standalone hours to delivered-core scale (default: manifest scale, else 1)",
  "  --standalone <h>      standalone full-module hours, when known",
  "  --json                print JSON instead of text",
  "",
  "JSON manifest: { scale, hoursPerItem, anchors: [{id, hours, actual}], capabilities: [{id, name, keywords: [], note}] }",
  "Text manifest: one directive per line: scale <n> | hours-per-item <n> | anchor <id> <hours> [actual <hours>] | capability <id> | <name> | <kw1, kw2> | <note>",
].join("\n");

const STOP = new Set("a an and the of for to in on by with or is are be as at from that this its it their each per when into any all not no only can".split(" "));
const fail = (message) => {
  process.stderr.write(message + "\n");
  process.exit(2);
};
const parseArgs = (argv) => {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") return { help: true };
    if (arg === "--json") { out.json = true; continue; }
    if (!arg.startsWith("--")) fail("Unexpected argument: " + arg);
    const key = arg.slice(2);
    if (!["id", "scope", "core", "scale", "standalone"].includes(key)) fail("Unknown flag: " + arg);
    if (i + 1 >= argv.length) fail("Missing value for " + arg);
    out[key] = argv[++i];
  }
  return out;
};
const number = (value, label) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0) fail(label + " must be a non-negative number: " + value);
  return n;
};
const parseTextManifest = (text) => {
  const manifest = { anchors: [], capabilities: [] };
  text.split("\n").map((line) => line.trim()).filter((line) => line && !line.startsWith("#")).forEach((line) => {
    const [head, ...rest] = line.split(/\s+/);
    const body = rest.join(" ");
    if (head === "scale") manifest.scale = number(body, "scale");
    else if (head === "hours-per-item") manifest.hoursPerItem = number(body, "hours-per-item");
    else if (head === "anchor") {
      const parts = body.split(/\s+/);
      const anchor = { id: parts[0], hours: number(parts[1], "anchor hours") };
      if (parts[2] === "actual") anchor.actual = number(parts[3], "actual hours");
      manifest.anchors.push(anchor);
    } else if (head === "capability") {
      const [id, name, keywords = "", note = ""] = body.split("|").map((part) => part.trim());
      manifest.capabilities.push({ id, name: name || id, keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean), note });
    } else fail("Unknown manifest directive: " + line);
  });
  return manifest;
};
const loadManifest = (path) => {
  if (!existsSync(path)) fail("Core manifest not found: " + path);
  const text = readFileSync(path, "utf8");
  return text.trim().startsWith("{") ? JSON.parse(text) : parseTextManifest(text);
};
const loadScope = (value) => (existsSync(value) && statSync(value).isFile() ? readFileSync(value, "utf8") : value);
const splitItems = (text) =>
  text
    .replace(/\r/g, "")
    .split(/\n|;|(?<=[a-z0-9)])\.\s+(?=[A-Z])/)
    .map((item) => item.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 2);
const stem = (word) => word.replace(/(ies)$/, "y").replace(/(sses|s)$/, (m) => (m === "sses" ? "ss" : "")).replace(/(ing|ed)$/, "");
const tokens = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const phraseHit = (item, keyword) => {
  const hay = " " + item.toLowerCase().replace(/[^a-z0-9]+/g, " ") + " ";
  const needle = " " + keyword.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
  return needle.trim().length > 0 && hay.includes(needle);
};
const matchCapability = (item, capability) => {
  const keywords = capability.keywords && capability.keywords.length ? capability.keywords : [capability.name || capability.id];
  const phrase = keywords.find((keyword) => phraseHit(item, keyword));
  if (phrase) return { strength: 1, via: phrase };
  const itemTokens = new Set(tokens(item));
  const capTokens = new Set(tokens([capability.name || "", ...keywords].join(" ")));
  const shared = [...capTokens].filter((token) => itemTokens.has(token));
  return shared.length >= 2 || (shared.length === 1 && capTokens.size === 1) ? { strength: 0.5, via: shared.join(", ") } : null;
};
const classify = (items, capabilities) =>
  items.map((item) => {
    const matches = capabilities
      .map((capability) => ({ capability, hit: matchCapability(item, capability) }))
      .filter((entry) => entry.hit)
      .sort((a, b) => b.hit.strength - a.hit.strength);
    return { item, matches };
  });
const anchorHours = (anchors) => anchors.map((a) => (a.actual !== undefined ? Number(a.actual) : Number(a.hours))).filter(Number.isFinite);
const round1 = (n) => Math.round(n * 10) / 10;
const calibrate = ({ classified, manifest, scale, standalone }) => {
  const hours = anchorHours(manifest.anchors || []);
  if (!hours.length) fail("Core manifest needs at least one anchor with hours");
  const avg = hours.reduce((a, b) => a + b, 0) / hours.length;
  const min = Math.min(...hours);
  const max = Math.max(...hours);
  const total = classified.length;
  const covered = classified.filter((entry) => entry.matches.length);
  const overlap = total ? covered.reduce((sum, entry) => sum + entry.matches[0].hit.strength, 0) / total : 0;
  const netNew = total - covered.length;
  const hoursPerItem = manifest.hoursPerItem !== undefined ? Number(manifest.hoursPerItem) : avg / 3;
  const standaloneMid = standalone !== undefined ? standalone : total * hoursPerItem / scale;
  const scaledStandalone = standaloneMid * scale;
  const mid = scaledStandalone * (1 - overlap);
  const basis = anchorsBasis(manifest.anchors || []);
  return {
    anchors: { count: hours.length, min: round1(min), avg: round1(avg), max: round1(max), basis },
    scale,
    items: total,
    coveredItems: covered.length,
    netNewItems: netNew,
    overlapRatio: Math.round(overlap * 100) / 100,
    standaloneHours: round1(standaloneMid),
    scaledStandaloneHours: round1(scaledStandalone),
    low: round1(mid * (min / avg)),
    mid: round1(mid),
    high: round1(Math.min(mid * (max / avg) * 1.15, scaledStandalone)),
  };
};
const anchorsBasis = (anchors) => (anchors.length && anchors.every((a) => a.actual !== undefined) ? "actual" : anchors.some((a) => a.actual !== undefined) ? "mixed" : "priced");
const report = ({ id, classified, capabilities, result }) => {
  const covered = classified.filter((entry) => entry.matches.length);
  const netNew = classified.filter((entry) => !entry.matches.length);
  const checklist = capabilities.map((capability) => {
    const hits = covered.filter((entry) => entry.matches.some((m) => m.capability === capability)).map((entry) => entry.item);
    return { id: capability.id, name: capability.name || capability.id, note: capability.note || "", covers: hits };
  });
  return {
    id,
    already_covered: covered.map((entry) => ({
      item: entry.item,
      capabilities: entry.matches.map((m) => m.capability.id),
      overlap: entry.matches[0].hit.strength === 1 ? "direct" : "partial",
      via: entry.matches[0].hit.via,
    })),
    net_new: netNew.map((entry) => entry.item),
    calibrated_hours: { low: result.low, mid: result.mid, high: result.high },
    basis: result,
    what_core_already_covers: checklist,
  };
};
const renderText = (out) => {
  const b = out.basis;
  const lines = [
    "Estimate calibration: " + out.id,
    "",
    "already_covered (" + out.already_covered.length + "):",
    ...out.already_covered.map((c) => "  - " + c.item + "  [" + c.capabilities.join(", ") + "; " + c.overlap + " via \"" + c.via + "\"]"),
    "",
    "net_new (" + out.net_new.length + "):",
    ...out.net_new.map((item) => "  - " + item),
    "",
    "calibrated hours (low / mid / high): " + b.low + " / " + b.mid + " / " + b.high,
    "  anchors: " + b.anchors.count + " (" + b.anchors.basis + "), min " + b.anchors.min + " h, avg " + b.anchors.avg + " h, max " + b.anchors.max + " h",
    "  scale: " + b.scale + " | standalone: " + b.standaloneHours + " h | scaled standalone: " + b.scaledStandaloneHours + " h | overlap ratio: " + b.overlapRatio,
    "",
    "What core already covers:",
    ...out.what_core_already_covers.map((c) => "  [" + (c.covers.length ? "x" : " ") + "] " + c.id + " " + c.name + (c.note ? " - " + c.note : "") + (c.covers.length ? " (" + c.covers.length + " scope item" + (c.covers.length > 1 ? "s" : "") + ")" : "")),
  ];
  return lines.join("\n") + "\n";
};
const main = () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) { process.stdout.write(USAGE + "\n"); return; }
  for (const key of ["id", "scope", "core"]) if (!args[key]) fail("Missing --" + key + "\n" + USAGE);
  const manifest = loadManifest(args.core);
  const scale = args.scale !== undefined ? number(args.scale, "--scale") : manifest.scale !== undefined ? number(manifest.scale, "scale") : 1;
  const standalone = args.standalone !== undefined ? number(args.standalone, "--standalone") : undefined;
  const items = splitItems(loadScope(args.scope));
  if (!items.length) fail("Scope has no items");
  const capabilities = manifest.capabilities || [];
  const classified = classify(items, capabilities);
  const result = calibrate({ classified, manifest, scale, standalone });
  const out = report({ id: args.id, classified, capabilities, result });
  process.stdout.write(args.json ? JSON.stringify(out, null, 2) + "\n" : renderText(out));
};
main();
