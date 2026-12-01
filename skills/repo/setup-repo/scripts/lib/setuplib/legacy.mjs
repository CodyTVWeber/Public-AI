import path from "node:path";
import { legacyRegistered } from "./settings_merge.mjs";
import { isFile } from "./util.mjs";

export const RENAMED_FEATURES = { "claude-hooks": "agent-hooks" };
export const RENAMED_FILES = {
  "scripts/clean-code/claude-pre-tool-guard.sh": "scripts/clean-code/push-mr-guard.sh",
  "scripts/clean-code/cleancode/hooks.mjs": "scripts/clean-code/cleancode/adapters/claude/hooks.mjs",
  "scripts/clean-code/cleancode/session.mjs": "scripts/clean-code/cleancode/adapters/claude/session.mjs",
};
export const UPGRADE_NOTICE = "notice: hook scripts, flags and the claude-hooks feature were renamed (claude-hooks is now agent-hooks, "
  + "claude-pre-tool-guard.sh is now push-mr-guard.sh); re-run bootstrap.sh <target> --upgrade in every repo installed earlier";
const SETTINGS = [".claude/settings.json", ".claude/settings.local.json"];

export function legacyFindings(root, manifest) {
  const found = [];
  for (const name of manifest && Array.isArray(manifest.features) ? manifest.features : []) {
    if (name in RENAMED_FEATURES) found.push("record feature " + name + " is now " + RENAMED_FEATURES[name]);
  }
  for (const [old, now] of Object.entries(RENAMED_FILES)) {
    if (isFile(path.join(root, old))) found.push(old + " is now " + now);
  }
  for (const rel of SETTINGS) {
    const commands = legacyRegistered(path.join(root, rel));
    if (commands.length) found.push(rel + " registers " + commands.length + " old hook command" + (commands.length > 1 ? "s" : ""));
  }
  return found;
}
