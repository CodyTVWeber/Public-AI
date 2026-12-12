import { lstatSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { makeLink } from "./link.mjs";
import { hasLstat, isOurLink } from "./prune.mjs";
import { POINTER_BODY } from "./vendors.mjs";

const AGENTS = "AGENTS.md";
const MARKER_BEGIN = "<!-- ai-guardrails:begin -->";
const MARKER_END = "<!-- ai-guardrails:end -->";
const GUARDRAILS = "repo/setup-repo/assets/AGENTS.guardrails-sync.md";

export function injectGuardrails(cfg) {
  const dest = join(cfg.root, AGENTS);
  if (!hasLstat(dest) || isOurLink(dest, cfg.target) || isSymlink(dest)) return;
  const section = readSection(cfg);
  if (!section) return;
  const current = readFileSync(dest, "utf8");
  const next = mergeSection(current, section);
  if (next === current) return;
  writeFileSync(dest, next);
}

export function wireVendorPointers(cfg) {
  return cfg.vendors.flatMap((row) => pointerLink(cfg, row.entry));
}

function pointerLink(cfg, entry) {
  if (!entry || !cfg.paths.includes(entry)) return [];
  const dest = join(cfg.root, entry);
  if (hasLstat(dest)) return [];
  const src = join(cfg.target, entry);
  if (!hasLstat(src)) {
    mkdirSync(dirname(src), { recursive: true });
    writeFileSync(src, POINTER_BODY);
  }
  makeLink(dest, src);
  return [entry];
}

function readSection(cfg) {
  try {
    return readFileSync(join(cfg.target, GUARDRAILS), "utf8");
  } catch (err) {
    return missingSection(err);
  }
}

function mergeSection(current, section) {
  const block = section.endsWith("\n") ? section : `${section}\n`;
  if (sectionPattern().test(current)) return current.replace(sectionPattern(), () => block);
  return `${current.replace(/\n+$/, "")}\n\n${block}`;
}

function isSymlink(path) {
  try {
    return lstatSync(path).isSymbolicLink();
  } catch (err) {
    return missingSection(err);
  }
}

function sectionPattern() {
  const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`${escape(MARKER_BEGIN)}.*?${escape(MARKER_END)}\\n?`, "s");
}

function missingSection(_err) {
  return "";
}
