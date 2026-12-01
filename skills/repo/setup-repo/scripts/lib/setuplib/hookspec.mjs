export const PROJECT_DIR = '"$CLAUDE_PROJECT_DIR"';
const ADAPTER_DIR = "/adapters/claude/";

const CLAUDE_EVENTS = {
  "before-shell": ["PreToolUse", "Bash"],
  "after-shell": ["PostToolUse", "Bash"],
  "after-doc-edit": ["PostToolUse", "Write|Edit"],
  "after-code-edit": ["PostToolUse", "Write|Edit|MultiEdit"],
  "session-start": ["SessionStart", null],
  "turn-end": ["Stop", null],
};

const hook = (moment, command, timeout, legacy) => {
  const [event, matcher] = CLAUDE_EVENTS[moment];
  return { event, matcher, command, timeout, legacy };
};
const oldCleanCode = (name) => PROJECT_DIR + "/scripts/clean-code/" + name;
const oldGuard = (name) => PROJECT_DIR + "/scripts/guard/" + name;
const cleanCode = (name) => PROJECT_DIR + "/scripts/clean-code" + ADAPTER_DIR + name;
const guard = (name) => PROJECT_DIR + "/scripts/guard" + ADAPTER_DIR + name;

export const GROUPS = {
  guard: [hook("before-shell", cleanCode("push-mr-guard.sh"), 20, oldCleanCode("claude-pre-tool-guard.sh"))],
  "docs-lint": [hook("after-doc-edit", cleanCode("lint-docs.sh"), 10, oldCleanCode("lint-docs.sh --hook"))],
  analyzer: [hook("after-code-edit", cleanCode("code-quality-check.sh") + " --hook", 20, oldCleanCode("code-quality-check.sh --hook"))],
  stop: [hook("turn-end", cleanCode("code-quality-check.sh") + " --stop-hook", 60, oldCleanCode("code-quality-check.sh --stop-hook"))],
  "post-git": [hook("after-shell", cleanCode("post-git-check.sh"), 20, oldCleanCode("post-git-check.sh"))],
  "approval-gate": [hook("before-shell", guard("git-approval-guard.sh"), 10, oldGuard("git-approval-guard.sh"))],
  "research-ref": [hook("session-start", guard("research-ref.sh"), 20, oldGuard("research-ref.sh --hook"))],
};

export function specsFor(names) {
  const unknown = names.filter((name) => !(name in GROUPS));
  if (unknown.length) throw new Error(unknown.join(", "));
  return names.flatMap((name) => GROUPS[name]);
}

export const LEGACY_COMMANDS = Object.fromEntries(Object.values(GROUPS).flat().map((item) => [item.legacy, item.command]));
