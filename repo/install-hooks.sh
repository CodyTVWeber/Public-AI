#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: repo/install-hooks.sh [-h|--help]

Installs git hooks (once per clone). Cadence: shared/commit-and-ship.md (no test suites at commit;
change-aware suites run in CI or locally at pre-push when there is no CI).
  pre-commit   fast staged checks only: repo/check-privacy.sh (staged content and file names), then
               repo/check-vendor-specificity.sh --staged when present (vendor-neutral pack), then
               scripts/clean-code/check-clean-code.sh when present, else
               repo/setup-repo/assets/scripts/check-clean-code.sh (the canonical copy; it also
               runs the code-quality analyzer in --staged mode), then
               shared/check-languages.sh --staged when present (Bash or JavaScript only), then
               shared/check-db-outcome.sh --staged when present (no single migration file quotes in tests), then
               shared/check-default-deny.sh --staged when present (SQL tables stay private by default), then
               shared/check-run-modes.sh when present (app repos ship run/ presets and a human-first README boot section), then
               shared/check-design-tokens.sh when present (app repos: raw colors and inline styles stay in design-system paths), then
               shared/check-skill-catalog.sh when present (skill names match the catalog, Min tier column matches min-tier), then
               shared/check-slash-only.sh when present (slashOnly list equals the disable-model-invocation set), then
               shared/check-links.sh when present (relative markdown links under domain trees resolve)
  commit-msg   repo/check-privacy.sh --message  (the commit message)
  pre-push     repo/check-privacy.sh --range auto (added lines, names, messages and binaries of the
               commits being pushed; blocks on findings), then
               repo/check-vendor-specificity.sh --all when present, then repo/check-root.sh when present
               (tracked root names vs repo/root.allow), then the app, support, and docs MR size checks
               (check-mr-size-app.sh, check-mr-size-support.sh, check-mr-size-docs.sh beside
               scripts/clean-code/check-mr-size.sh when that tree exists, else under
               repo/setup-repo/assets/scripts/; each blocks on exit 1)
When <git-dir>/info/privacy-patterns or the user-level patterns file (see check-privacy.sh --help) exists at install time,
each hook sets PRIVACY_REQUIRE_PATTERNS=1 so deleting every patterns file blocks.
Warns when core.hooksPath is set: hooks install into that directory instead of .git/hooks, and every
repo sharing the path runs them.
A pre-existing hook that this script did not write (and that is not the legacy one-line privacy hook) is saved once as <name>.bak and still runs
after the privacy check. If <name>.bak already exists too, nothing is overwritten (exit 3).
Re-running is safe. Hooks are a backstop; merge approval follows merge-policy / commit-and-ship.
Exit: 0 installed, 2 usage, 3 precondition failed
EOF
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") ;;
  *) usage >&2; exit 2 ;;
esac

root="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "install-hooks: not a git repo" >&2; exit 3; }
cd "$root"
[ -f repo/check-privacy.sh ] || { echo "install-hooks: repo/check-privacy.sh missing" >&2; exit 3; }
hooks_dir="$(git rev-parse --git-path hooks)"
mkdir -p "$hooks_dir"
hooks_path_cfg="$(git config core.hooksPath || true)"
[ -z "$hooks_path_cfg" ] || echo "install-hooks: warning: core.hooksPath is set to $hooks_path_cfg; hooks go there, not to .git/hooks, and run for every repo sharing that path" >&2
user_patterns="${XDG_CONFIG_HOME:-${HOME:-}/.config}/public-ai/privacy-patterns"
require=""
{ [ -f "$(git rev-parse --git-path info/privacy-patterns)" ] || [ -f "$user_patterns" ] || [ -f "${PUBLIC_AI_PRIVACY_PATTERNS:-}" ]; } && require="export PRIVACY_REQUIRE_PATTERNS=1"

MARK='# managed-by: repo/install-hooks.sh'

install_hook() {
  local name="$1" body="$2" path
  path="$hooks_dir/$name"
  [ -L "$path" ] && rm -f "$path"
  if [ -e "$path" ] && ! grep -Fq "$MARK" "$path" && ! grep -Fq 'check-privacy.sh' "$path"; then
    if [ -e "$path.bak" ]; then
      echo "install-hooks: foreign $name hook exists and $name.bak is taken; move one aside" >&2
      exit 3
    fi
    cp -p "$path" "$path.bak"
    echo "backed up existing $name hook to $path.bak (still runs after the checks)"
  fi
  cat > "$path" <<HOOK
#!/usr/bin/env bash
$MARK
root="\$(git rev-parse --show-toplevel)"
$require
HOOK
  printf '%s\n' "$body" >> "$path"
  cat >> "$path" <<'HOOK'
[ -x "$0.bak" ] && exec "$0.bak" "$@"
exit 0
HOOK
  chmod +x "$path"
  echo "installed $path"
}

pre_commit_hook_body() {
  cat <<'EOF'
"$root/repo/check-privacy.sh" || exit $?
vendor="$root/repo/check-vendor-specificity.sh"
[ -x "$vendor" ] && { "$vendor" --staged || exit $?; }
clean_code="$root/scripts/clean-code/check-clean-code.sh"
[ -x "$clean_code" ] || clean_code="$root/repo/setup-repo/assets/scripts/check-clean-code.sh"
[ -x "$clean_code" ] && { "$clean_code" || exit $?; }
languages="$root/shared/check-languages.sh"
[ -x "$languages" ] && { "$languages" --staged || exit $?; }
db_outcome="$root/shared/check-db-outcome.sh"
[ -x "$db_outcome" ] && { "$db_outcome" --staged || exit $?; }
default_deny="$root/shared/check-default-deny.sh"
[ -x "$default_deny" ] && { "$default_deny" --staged || exit $?; }
run_modes="$root/shared/check-run-modes.sh"
[ -x "$run_modes" ] && { "$run_modes" || exit $?; }
design_tokens="$root/shared/check-design-tokens.sh"
[ -x "$design_tokens" ] && { "$design_tokens" || exit $?; }
catalog="$root/shared/check-skill-catalog.sh"
[ -x "$catalog" ] && { "$catalog" || exit $?; }
slash_only="$root/shared/check-slash-only.sh"
[ -x "$slash_only" ] && { "$slash_only" || exit $?; }
links="$root/shared/check-links.sh"
[ -x "$links" ] && { "$links" || exit $?; }
EOF
}

commit_msg_hook_body() {
  cat <<'EOF'
"$root/repo/check-privacy.sh" --message "$1" || exit $?
EOF
}

pre_push_hook_body() {
  cat <<'EOF'
"$root/repo/check-privacy.sh" --range auto || exit $?
vendor="$root/repo/check-vendor-specificity.sh"
[ -x "$vendor" ] && { "$vendor" --all || exit $?; }
root_check="$root/repo/check-root.sh"
[ -x "$root_check" ] && { "$root_check" || exit $?; }
size_dir="$root/scripts/clean-code"
[ -x "$size_dir/check-mr-size.sh" ] || size_dir="$root/repo/setup-repo/assets/scripts"
ran=0
for name in app support docs; do
  one="$size_dir/check-mr-size-$name.sh"
  [ -x "$one" ] || continue
  ran=1
  "$one"
  [ $? -eq 1 ] && exit 1
done
if [ "$ran" -eq 0 ] && [ -x "$size_dir/check-mr-size.sh" ]; then
  "$size_dir/check-mr-size.sh"
  [ $? -eq 1 ] && exit 1
fi
EOF
}

chmod +x repo/check-privacy.sh
[ -f repo/check-vendor-specificity.sh ] && chmod +x repo/check-vendor-specificity.sh
install_hook pre-commit "$(pre_commit_hook_body)"
install_hook commit-msg "$(commit_msg_hook_body)"
install_hook pre-push "$(pre_push_hook_body)"