#!/usr/bin/env bash
set -uo pipefail
usage() {
  printf '%s\n' \
    'Usage: check-privacy.sh [--content | --paths | --message FILE | --range REV_RANGE] [--strict] [-h|--help]' \
    'Privacy gate (PRIVACY.md). (none)=staged content+names+binaries; --content; --paths; --message FILE; --range REV|auto.' \
    '--strict / PRIVACY_REQUIRE_PATTERNS=1 / risk: none: missing patterns file blocks. See PRIVACY.md for pattern paths.' \
    'Exit: 0 clean, 1 blocked, 2 usage, 3 not a git repo / missing message / bad range'
}
mode=all
msgfile=""
range_arg=""
strict="${PRIVACY_REQUIRE_PATTERNS:-0}"
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --content) mode=content ;;
    --paths) mode=paths ;;
    --strict) strict=1 ;;
    --message) mode=message; shift; [ $# -gt 0 ] || { usage >&2; exit 2; }; msgfile="$1" ;;
    --range) mode=range; shift; [ $# -gt 0 ] || { usage >&2; exit 2; }; range_arg="$1" ;;
    *) usage >&2; exit 2 ;;
  esac
  shift
done
[ "$mode" != message ] || case "$msgfile" in /*) ;; *) msgfile="$PWD/$msgfile" ;; esac
root="$(git rev-parse --show-toplevel 2>/dev/null)" || { echo "check-privacy: not a git repo" >&2; exit 3; }
cd "$root"
grep -Eqx 'risk:[[:space:]]*none[[:space:]]*' .mr-size 2>/dev/null && strict=1
[ "$mode" != message ] || [ -f "$msgfile" ] || { echo "check-privacy: no such file: $msgfile" >&2; exit 3; }
default_base_ref() { :; }
BRANCH_LIB="$root/repo/setup-repo/assets/scripts/default-branch.sh"
[ ! -f "$BRANCH_LIB" ] || . "$BRANCH_LIB"
ALLOW_FILE=".privacyallow"
ALLOW_FILE_KEY="file"
TICKET_RE='\b[A-Z]{2,}-[0-9]+\b'
MESSAGE_TICKET_RE='\b[A-Z][A-Z0-9]+-[0-9]+\b'
MESSAGE_TICKET_LABEL='tracker key in commit message: drop the key, Public-AI commits never carry private tracker ids; write "<type>: <desc>"'
ticket_re="$TICKET_RE"
ticket_label="ticket id"
EMAIL_RE='[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}'
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-privacy.sh"
failed=0
EMPLOYER_PATTERN="${PRIVACY_EMPLOYER_PATTERN:-}"
EXEMPT_FILE=".privacyexempt"
exempt_for() { [ -f "$EXEMPT_FILE" ] || return 0; awk -v k="$1" '$1 == k { sub(/^[^ ]+ +/, ""); r = r (r == "" ? "" : "|") $0 } END { print r }' "$EXEMPT_FILE"; }
VERSION_EXEMPT="$(exempt_for version)"
TICKET_EXEMPT="$(exempt_for ticket)"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
CONTENT="$tmp/content"; META="$tmp/meta"; ALLOWNUMS="$tmp/allowed"
: > "$CONTENT"; : > "$META"; : > "$ALLOWNUMS"
staged_names=(); range=(); LOCAL_PATTERN=""; TRAILERS=0
patterns_file="$(git rev-parse --git-path info/privacy-patterns)"
user_patterns_file="${XDG_CONFIG_HOME:-${HOME:-}/.config}/public-ai/privacy-patterns"
extra_patterns_file="${PUBLIC_AI_PRIVACY_PATTERNS:-}"
[ "$extra_patterns_file" != "$user_patterns_file" ] || extra_patterns_file=""
patterns_label="$patterns_file or ${extra_patterns_file:+$extra_patterns_file or }$user_patterns_file"
source_cmd=(git diff --cached)
load_local_patterns
validate_allow_files
ALLOW_FILES_RE="$(allow_files_regex)"
[ "$mode" != range ] || resolve_range
case "$mode" in all|content|range) allow_change_notice ;; esac
[ "$mode" = message ] || collect_names
run_mode "$mode"
[ "$failed" -eq 0 ] || {
  printf '%s\n' '' 'BLOCKED: content matched privacy rules (see PRIVACY.md).' '' \
    'Fix the lines above, or if a match is a false positive:' \
    '  - add a regex to .privacyallow, or' \
    '  - re-run with `git commit --no-verify` if you are certain' ''
  exit 1
}
exit 0
