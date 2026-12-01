import fs from "node:fs";
import { fileHash } from "./drift.mjs";
import { RENAMED_FILES } from "./legacy.mjs";
import { Step } from "./plan_model.mjs";
import { loadRecord } from "./record.mjs";
import { legacyRegistered, migrateLegacy } from "./settings_merge.mjs";
import { isFile } from "./util.mjs";

const RERUN = "rerun with --upgrade";

function settingsStep(ctx) {
  const file = ctx.dest(ctx.settingsRel);
  const old = legacyRegistered(file);
  if (!old.length) return [];
  if (!ctx.options.upgrade) {
    return [new Step("legacy-hooks", "manual", ctx.settingsRel, old.length + " hook commands use the old script names: " + RERUN)];
  }
  return [new Step("legacy-hooks", "merge", ctx.settingsRel, "rewrites " + old.length + " old hook commands to the adapter paths",
    { run: () => migrateLegacy(file) })];
}

function fileStep(ctx, record, [old, now]) {
  const id = "legacy:" + old;
  if (!ctx.options.upgrade) return new Step(id, "manual", old, "renamed to " + now + ": " + RERUN);
  const recorded = record && record.files && record.files[old] ? record.files[old].hash : null;
  if (!ctx.options.force && recorded !== fileHash(ctx.dest(old))) {
    return new Step(id, "manual", old, "renamed to " + now + " and modified locally: kept; delete it by hand, or rerun with --force");
  }
  ctx.removed.add(old);
  return new Step(id, "merge", old, "removes the unchanged copy; replaced by " + now, { run: () => fs.rmSync(ctx.dest(old)) });
}

export function legacySteps(ctx) {
  const record = loadRecord(ctx.root);
  const present = Object.entries(RENAMED_FILES).filter(([old]) => isFile(ctx.dest(old)));
  return [...settingsStep(ctx), ...present.map((entry) => fileStep(ctx, record, entry))];
}
