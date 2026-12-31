#!/usr/bin/env node
import { existsSync, readFileSync, statSync } from "node:fs";
import { exitUsage } from "../../../shared/exit-usage.mjs";
import { parseJson } from "../../../shared/parse-json.mjs";
import { splitLines } from "../../../shared/split-lines.mjs";
const main = () => {
  const args = parseArgs(process.argv.slice(2));
  if (args.help) return void process.stdout.write(USAGE + "\n");
  REQUIRED.forEach((key) => { if (!args[key]) exitUsage("Missing --" + key + "\n" + USAGE); });
  const manifest = loadManifest(args.core);
  const items = splitItems(loadScope(args.scope));
  if (!items.length) exitUsage("Scope has no items");
  const capabilities = asList(manifest.capabilities);
  const classified = classify(items, capabilities);
  const scale = nonNeg([args.scale, manifest.scale, 1].find((v) => v !== undefined), "scale");
  const standalone = args.standalone !== undefined ? nonNeg(args.standalone, "--standalone") : undefined;
  const out = report({
    id: args.id,
    classified,
    capabilities,
    result: calibrate({ classified, manifest, scale, standalone }),
  });
  process.stdout.write([renderText(out), JSON.stringify(out, null, 2) + "\n"][Number(Boolean(args.json))]);
};
const parseArgs = (argv) => {
  const out = {};
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (BOOL_FLAGS[arg]) { out[BOOL_FLAGS[arg]] = true; continue; }
    const key = VALUE_FLAGS[arg];
    if (!key) exitUsage(["Unexpected argument: ", "Unknown flag: "][Number(arg.startsWith("--"))] + arg);
    if (i + 1 >= argv.length) exitUsage("Missing value for " + arg);
    out[key] = argv[++i];
  }
  return out;
};
const loadManifest = (path) => {
  if (!existsSync(path)) exitUsage("Core manifest not found: " + path);
  const text = readFileSync(path, "utf8");
  if (!text.trim().startsWith("{")) return parseTextManifest(text);
  const json = parseJson(text);
  if (!json) exitUsage("Core manifest JSON is invalid: " + path);
  return json;
};
const parseTextManifest = (text) => {
  const manifest = { anchors: [], capabilities: [] };
  splitLines(text).map((l) => l.trim()).filter((l) => l && !l.startsWith("#")).forEach((line) => {
    const [head, ...rest] = line.split(/\s+/);
    const apply = DIRECTIVES[head];
    if (!apply) exitUsage("Unknown manifest directive: " + line);
    apply(manifest, rest.join(" "));
  });
  return manifest;
};
const parseAnchor = (body) => {
  const parts = body.split(/\s+/);
  const anchor = { id: parts[0], hours: nonNeg(parts[1], "anchor hours") };
  if (parts[2] === "actual") anchor.actual = nonNeg(parts[3], "actual hours");
  return anchor;
};
const parseCapability = (body) => {
  const [id, name, keywords = "", note = ""] = body.split("|").map((p) => p.trim());
  return { id, name: or(name, id), keywords: keywords.split(",").map((k) => k.trim()).filter(Boolean), note };
};
const loadScope = (value) => {
  if (existsSync(value) && statSync(value).isFile()) return readFileSync(value, "utf8");
  return value;
};
const splitItems = (text) =>
  text.replace(/\r/g, "").split(/\n|;|(?<=[a-z0-9)])\.\s+(?=[A-Z])/)
    .map((item) => item.replace(/^\s*(?:[-*•]|\d+[.)])\s*/, "").replace(/\s+/g, " ").trim())
    .filter((item) => item.length > 2);
const classify = (items, capabilities) =>
  items.map((item) => ({
    item,
    matches: capabilities
      .map((capability) => ({ capability, hit: matchCapability(item, capability) }))
      .filter((entry) => entry.hit)
      .sort((a, b) => b.hit.strength - a.hit.strength),
  }));
const matchCapability = (item, capability) => {
  const keywords = capability.keywords?.length ? capability.keywords : [or(capability.name, capability.id)];
  const phrase = keywords.find((keyword) => phraseHit(item, keyword));
  if (phrase) return { strength: 1, via: phrase };
  const itemTokens = new Set(tokens(item));
  const capTokens = new Set(tokens([or(capability.name, ""), ...keywords].join(" ")));
  const shared = [...capTokens].filter((token) => itemTokens.has(token));
  if (shared.length + Number(shared.length === 1) * Number(capTokens.size === 1) < 2) return null;
  return { strength: PARTIAL, via: shared.join(", ") };
};
const phraseHit = (item, keyword) => {
  const needle = normalize(keyword);
  if (needle.length <= 2) return false;
  return normalize(item).includes(needle);
};
const tokens = (text) =>
  text.toLowerCase().replace(/[^a-z0-9]+/g, " ").split(" ").filter((w) => w.length > 2 && !STOP.has(w)).map(stem);
const stem = (word) =>
  word.replace(/(ies)$/, "y").replace(/(sses|s)$/, (m) => ["", "ss"][Number(m === "sses")]).replace(/(ing|ed)$/, "");
const normalize = (text) => " " + text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim() + " ";
const calibrate = ({ classified, manifest, scale, standalone }) => {
  const anchors = asList(manifest.anchors);
  const hours = anchors.map((a) => Number([a.hours, a.actual][Number(a.actual !== undefined)])).filter(Number.isFinite);
  if (!hours.length) exitUsage("Core manifest needs at least one anchor with hours");
  const avg = hours.reduce((a, b) => a + b, 0) / hours.length;
  const covered = classified.filter((entry) => entry.matches.length);
  const total = classified.length;
  const overlap = covered.reduce((sum, entry) => sum + entry.matches[0].hit.strength, 0) / Math.max(total, 1) * Number(total > 0);
  const hoursPerItem = [avg / 3, Number(manifest.hoursPerItem)][Number(manifest.hoursPerItem !== undefined)];
  const standaloneMid = [total * hoursPerItem / scale, standalone][Number(standalone !== undefined)];
  return band({ hours, avg, scale, total, coveredItems: covered.length, overlap, standaloneMid, anchors });
};
const band = ({ hours, avg, scale, total, coveredItems, overlap, standaloneMid, anchors }) => {
  const min = Math.min(...hours);
  const max = Math.max(...hours);
  const scaled = standaloneMid * scale;
  const mid = scaled * (1 - overlap);
  const actuals = anchors.filter((a) => a.actual !== undefined).length;
  return {
    anchors: {
      count: hours.length, min: round1(min), avg: round1(avg), max: round1(max),
      basis: BASIS[Number(actuals > 0) + Number(actuals === anchors.length) * Number(anchors.length > 0)],
    },
    scale, items: total, coveredItems, netNewItems: total - coveredItems,
    overlapRatio: Math.round(overlap * 100) / 100,
    standaloneHours: round1(standaloneMid), scaledStandaloneHours: round1(scaled),
    low: round1(mid * (min / avg)), mid: round1(mid), high: round1(Math.min(mid * (max / avg) * 1.15, scaled)),
  };
};
const report = ({ id, classified, capabilities, result }) => {
  const covered = classified.filter((entry) => entry.matches.length);
  return {
    id,
    already_covered: covered.map((entry) => ({
      item: entry.item,
      capabilities: entry.matches.map((m) => m.capability.id),
      overlap: OVERLAP[Number(entry.matches[0].hit.strength === 1)],
      via: entry.matches[0].hit.via,
    })),
    net_new: classified.filter((entry) => !entry.matches.length).map((entry) => entry.item),
    calibrated_hours: { low: result.low, mid: result.mid, high: result.high },
    basis: result,
    what_core_already_covers: capabilities.map((capability) => ({
      id: capability.id, name: or(capability.name, capability.id), note: or(capability.note, ""),
      covers: covered.filter((entry) => entry.matches.some((m) => m.capability === capability)).map((entry) => entry.item),
    })),
  };
};
const renderText = (out) => {
  const b = out.basis;
  return [
    "Estimate calibration: " + out.id, "",
    "already_covered (" + out.already_covered.length + "):",
    ...out.already_covered.map((c) => "  - " + c.item + "  [" + c.capabilities.join(", ") + "; " + c.overlap + " via \"" + c.via + "\"]"),
    "", "net_new (" + out.net_new.length + "):", ...out.net_new.map((item) => "  - " + item), "",
    "calibrated hours (low / mid / high): " + b.low + " / " + b.mid + " / " + b.high,
    "  anchors: " + b.anchors.count + " (" + b.anchors.basis + "), min " + b.anchors.min + " h, avg " + b.anchors.avg + " h, max " + b.anchors.max + " h",
    "  scale: " + b.scale + " | standalone: " + b.standaloneHours + " h | scaled standalone: " + b.scaledStandaloneHours + " h | overlap ratio: " + b.overlapRatio,
    "", "What core already covers:",
    ...out.what_core_already_covers.map((c) =>
      "  [" + MARK[Number(c.covers.length > 0)] + "] " + c.id + " " + c.name +
      ["", " - " + c.note][Number(Boolean(c.note))] +
      ["", " (" + c.covers.length + " scope item" + ["", "s"][Number(c.covers.length !== 1)] + ")"][Number(c.covers.length > 0)]),
  ].join("\n") + "\n";
};
const nonNeg = (value, label) => {
  const n = Number(value);
  if (Number.isFinite(n) * Number(n >= 0)) return n;
  exitUsage(label + " must be a non-negative number: " + value);
};
const asList = (value) => Array.isArray(value) ? value : [];
const or = (value, alt) => [alt, value][Number(Boolean(value))];
const round1 = (n) => Math.round(n * 10) / 10;
const USAGE = "Usage: node estimate-calibrate_run.mjs --id <chunk> --scope <text|file> --core <file> [--scale <n>] [--standalone <h>] [--json]";
const REQUIRED = ["id", "scope", "core"];
const STOP = new Set("a an and the of for to in on by with or is are be as at from that this its it their each per when into any all not no only can".split(" "));
const BOOL_FLAGS = { "--json": "json", "--help": "help", "-h": "help" };
const VALUE_FLAGS = { "--id": "id", "--scope": "scope", "--core": "core", "--scale": "scale", "--standalone": "standalone" };
const BASIS = ["priced", "mixed", "actual"];
const OVERLAP = ["partial", "direct"];
const MARK = [" ", "x"];
const PARTIAL = 0.5;
const DIRECTIVES = {
  scale: (m, body) => { m.scale = nonNeg(body, "scale"); },
  "hours-per-item": (m, body) => { m.hoursPerItem = nonNeg(body, "hours-per-item"); },
  anchor: (m, body) => { m.anchors.push(parseAnchor(body)); },
  capability: (m, body) => { m.capabilities.push(parseCapability(body)); },
};
main();
