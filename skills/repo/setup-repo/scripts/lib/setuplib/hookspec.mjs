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

const hook = (moment, command, timeout) => {
  const [event, matcher] = CLAUDE_EVENTS[moment];
  return { event, matcher, command, timeout };
};
const cleanCode = (name) => PROJECT_DIR + "/scripts/clean-code" + ADAPTER_DIR + name;
const guard = (name) => PROJECT_DIR + "/scripts/guard" + ADAPTER_DIR + name;

export const GROUPS = {
  guard: [hook("before-shell", cleanCode("push-mr-guard.sh"), 20)],
  "docs-lint": [hook("after-doc-edit", cleanCode("lint-docs.sh"), 10)],
  analyzer: [hook("after-code-edit", cleanCode("code-quality-check.sh") + " --hook", 20)],
  stop: [hook("turn-end", cleanCode("code-quality-check.sh") + " --stop-hook", 60)],
  "post-git": [hook("after-shell", cleanCode("post-git-check.sh"), 20)],
  "approval-gate": [hook("before-shell", guard("git-approval-guard.sh"), 10)],
  "research-ref": [hook("session-start", guard("research-ref.sh"), 20)],
};

export function specsFor(names) {
  const unknown = names.filter((name) => !(name in GROUPS));
  if (unknown.length) throw new Error(unknown.join(", "));
  return names.flatMap((name) => GROUPS[name]);
}
