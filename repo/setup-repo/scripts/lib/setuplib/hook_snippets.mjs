const PRE_COMMIT = "pre-commit";
const EXIT = " || exit $?";
const PRE_PUSH = "pre-push";
const ROOT = '"$root/';
const COMMANDS = "  commands:";
const RUN = "      run: ";
const PRE_COMMIT_CALL = "scripts/clean-code/check-clean-code.sh";
const PRE_PUSH_CALL = "scripts/clean-code/pre-push-gate.sh";
const PRIVACY_CALL = "scripts/check-privacy.sh";
export const OWN_MARKER = "managed-by: setup-repo";
export const SHEBANG = "#!/usr/bin/env sh";

export function huskyLines(hook, privacy) {
  if (hook === PRE_COMMIT) {
    const lines = privacy ? [PRIVACY_CALL + EXIT] : [];
    return [...lines, PRE_COMMIT_CALL + EXIT];
  }
  if (hook === PRE_PUSH) return [PRE_PUSH_CALL + EXIT];
  return privacy ? [PRIVACY_CALL + ' --message "$1" || exit $?'] : [];
}

export function huskyMarker(hook) {
  return { [PRE_COMMIT]: PRE_COMMIT_CALL, [PRE_PUSH]: PRE_PUSH_CALL, "commit-msg": PRIVACY_CALL }[hook];
}

export function nativeBody(hook, privacy) {
  const lines = [SHEBANG.replace("sh", "bash"), "# " + OWN_MARKER, 'root="$(git rev-parse --show-toplevel)"'];
  if (hook === PRE_COMMIT) {
    if (privacy) lines.push('[ -x "$root/' + PRIVACY_CALL + '" ] && { "$root/' + PRIVACY_CALL + '" || exit $?; }');
    lines.push(ROOT + PRE_COMMIT_CALL + '" || exit $?');
  } else if (hook === PRE_PUSH) lines.push(ROOT + PRE_PUSH_CALL + '" || exit $?');
  else lines.push(ROOT + PRIVACY_CALL + '" --message "$1" || exit $?');
  lines.push('[ -x "$0.bak" ] && exec "$0.bak" "$@"', "exit 0");
  return lines.join("\n") + "\n";
}

export function lefthookSnippet(privacy) {
  const commit = [COMMANDS];
  if (privacy) commit.push("    privacy:", RUN + PRIVACY_CALL);
  commit.push("    clean-code:", RUN + PRE_COMMIT_CALL);
  const lines = ["pre-commit:", ...commit, "pre-push:", COMMANDS, "    mr-size:", RUN + PRE_PUSH_CALL];
  if (privacy) lines.push("commit-msg:", COMMANDS, "    privacy:", RUN + PRIVACY_CALL + " --message {1}");
  return lines.join("\n") + "\n";
}

function precommitHook(hookId, entry, stage) {
  return ["      - id: " + hookId, "        name: " + hookId, "        entry: " + entry, "        language: system",
    "        pass_filenames: false", "        always_run: true", "        stages: [" + stage + "]"];
}

export function precommitSnippet(privacy) {
  const lines = ["  - repo: local", "    hooks:"];
  if (privacy) lines.push(...precommitHook("privacy", PRIVACY_CALL, PRE_COMMIT));
  lines.push(...precommitHook("clean-code", PRE_COMMIT_CALL, PRE_COMMIT));
  lines.push(...precommitHook("mr-size", PRE_PUSH_CALL, PRE_PUSH));
  return lines.join("\n") + "\n";
}

export function callsSnippet(privacy) {
  const lines = privacy ? [PRIVACY_CALL] : [];
  lines.push(PRE_COMMIT_CALL + "   (pre-commit)", PRE_PUSH_CALL + "   (pre-push)");
  return lines.join("\n") + "\n";
}
