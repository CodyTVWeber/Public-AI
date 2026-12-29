import fs from "node:fs";
import path from "node:path";
import { fileHash } from "./drift.mjs";
import { CLAUDE_RULES, OLD_RECORD_PATH, RULES_DIR } from "./layout.mjs";
import { oldRulesDir, RENAMED_FILES } from "./legacy.mjs";
import { Step } from "./plan_model.mjs";
import { loadRecord } from "./record.mjs";
import { legacyRegistered, migrateLegacy } from "./settings_merge.mjs";
import { ruleSource } from "./sources.mjs";
import { isFile } from "./util.mjs";
const MANUAL = "manual";
const LEGACY_RULES = "legacy-rules";

const RERUN = "rerun with --upgrade";

function settingsStep(ctx) {
  const file = ctx.dest(ctx.settingsRel);
  const old = legacyRegistered(file);
  if (!old.length) return [];
  if (!ctx.options.upgrade) {
    return [new Step("legacy-hooks", MANUAL, ctx.settingsRel, old.length + " hook commands use the old script names: " + RERUN)];
  }
  return [new Step("legacy-hooks", "merge", ctx.settingsRel, "rewrites " + old.length + " old hook commands to the adapter paths",
    { run: () => migrateLegacy(file) })];
}

function fileStep(ctx, record, [old, now]) {
  const id = "legacy:" + old;
  if (!ctx.options.upgrade) return new Step(id, MANUAL, old, "renamed to " + now + ": " + RERUN);
  const recorded = record && record.files && record.files[old] ? record.files[old].hash : null;
  if (!ctx.options.force && recorded !== fileHash(ctx.dest(old))) {
    return new Step(id, MANUAL, old, "renamed to " + now + " and modified locally: kept; delete it by hand, or rerun with --force");
  }
  ctx.removed.add(old);
  return new Step(id, "merge", old, "removes the unchanged copy; replaced by " + now, { run: () => fs.rmSync(ctx.dest(old)) });
}

function listFiles(dir, rel) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const next = rel + "/" + entry.name;
    return entry.isDirectory() ? listFiles(path.join(dir, entry.name), next) : [next];
  });
}

function unmodifiedCopy(ctx, record, rel) {
  const file = ctx.dest(rel);
  if (!fs.lstatSync(file).isFile()) return false;
  const recorded = record && record.files && record.files[rel] ? record.files[rel].hash : null;
  const asset = ruleSource(rel.slice(CLAUDE_RULES.length + 1));
  return fileHash(file) === recorded || (asset !== null && fileHash(file) === fileHash(asset));
}

function rulesStep(ctx, record) {
  if (!oldRulesDir(ctx.root, record)) return [];
  const files = listFiles(ctx.dest(CLAUDE_RULES), CLAUDE_RULES);
  const kept = files.filter((rel) => !unmodifiedCopy(ctx, record, rel));
  const reason = CLAUDE_RULES + " moves to " + RULES_DIR + " and becomes a link";
  if (kept.length) {
    return [new Step(LEGACY_RULES, MANUAL, CLAUDE_RULES, reason + ", but " + kept.length + " files are not unmodified installed copies ("
      + kept.slice(0, 3).join(", ") + "): move them into " + RULES_DIR + " or delete them, then rerun with --upgrade")];
  }
  if (!ctx.options.upgrade) return [new Step(LEGACY_RULES, MANUAL, CLAUDE_RULES, reason + ": " + RERUN)];
  for (const rel of files) ctx.removed.add(rel);
  ctx.relinkRules = true;
  return [new Step(LEGACY_RULES, "merge", CLAUDE_RULES, reason + " (removes " + files.length + " unmodified copies)",
    { run: () => fs.rmSync(ctx.dest(CLAUDE_RULES), { recursive: true }) })];
}

export function legacySteps(ctx) {
  const record = loadRecord(ctx.root);
  const present = Object.entries(RENAMED_FILES).filter(([old]) => isFile(ctx.dest(old)));
  return [...settingsStep(ctx), ...present.map((entry) => fileStep(ctx, record, entry)), ...rulesStep(ctx, record)];
}

export function legacyTailSteps(ctx) {
  if (!isFile(ctx.dest(OLD_RECORD_PATH))) return [];
  const reason = "the install record moved to .ai/guardrails.json";
  if (!ctx.options.upgrade) return [new Step("legacy-record", MANUAL, OLD_RECORD_PATH, reason + ": " + RERUN)];
  return [new Step("legacy-record", "merge", OLD_RECORD_PATH, reason + ": removes the old copy", { run: () => fs.rmSync(ctx.dest(OLD_RECORD_PATH)) })];
}
