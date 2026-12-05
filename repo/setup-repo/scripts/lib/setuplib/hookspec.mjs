const BEFORE_SHELL = "before-shell";
const POSTTOOLUSE = "PostToolUse";
export const PROJECT_DIR = '"$CLAUDE_PROJECT_DIR"';
const ADAPTER_DIR = "/adapters/claude/";

const CLAUDE_EVENTS = {
  [BEFORE_SHELL]: ["PreToolUse", "Bash"],
  "after-shell": [POSTTOOLUSE, "Bash"],
  "after-doc-edit": [POSTTOOLUSE, "Write|Edit"],
  "after-code-edit": [POSTTOOLUSE, "Write|Edit|MultiEdit"],
  "session-start": ["SessionStart", null],
  "turn-end": ["Stop", null],
};

const hook = (moment, command, extra) => {
  const [event, matcher] = CLAUDE_EVENTS[moment];
  return { event, matcher, command, ...extra };
};
const oldCleanCode = (name) => PROJECT_DIR + "/scripts/clean-code/" + name;
const oldGuard = (name) => PROJECT_DIR + "/repo/guard/" + name;
const cleanCode = (name) => PROJECT_DIR + "/scripts/clean-code" + ADAPTER_DIR + name;
const guard = (name) => PROJECT_DIR + "/scripts/guard" + ADAPTER_DIR + name;

export const GROUPS = {
  guard: [hook(BEFORE_SHELL, cleanCode("push-mr-guard.sh"), { timeout: 20, legacy: oldCleanCode("claude-pre-tool-guard.sh") })],
  "docs-lint": [hook("after-doc-edit", cleanCode("lint-docs.sh"), { timeout: 10, legacy: oldCleanCode("lint-docs.sh --hook") })],
  analyzer: [hook("after-code-edit", cleanCode("code-quality-check.sh") + " --hook", { timeout: 20, legacy: oldCleanCode("code-quality-check.sh --hook") })],
  stop: [hook("turn-end", cleanCode("code-quality-check.sh") + " --stop-hook", { timeout: 60, legacy: oldCleanCode("code-quality-check.sh --stop-hook") })],
  "post-git": [hook("after-shell", cleanCode("post-git-check.sh"), { timeout: 20, legacy: oldCleanCode("post-git-check.sh") })],
  "approval-gate": [hook(BEFORE_SHELL, guard("git-approval-guard.sh"), { timeout: 10, legacy: oldGuard("git-approval-guard.sh") })],
  "research-ref": [hook("session-start", guard("research-ref.sh"), { timeout: 20, legacy: oldGuard("research-ref.sh --hook") })],
};

export function specsFor(names) {
  const unknown = names.filter((name) => !(name in GROUPS));
  if (unknown.length) throw new Error(unknown.join(", "));
  return names.flatMap((name) => GROUPS[name]);
}

export const LEGACY_COMMANDS = Object.fromEntries(Object.values(GROUPS).flat().map((item) => [item.legacy, item.command]));
