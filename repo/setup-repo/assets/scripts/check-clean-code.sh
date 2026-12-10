#!/usr/bin/env bash
set -uo pipefail
case "${1:-}" in
  -h|--help)
    cat <<'EOF'
Usage: check-clean-code.sh [files...]   (default: staged files)
Env:   FILE_SOFT (default 200) warn; FILE_HARD (default 400) fail when a file at or over it grows;
       CLEAN_CODE_SKIP=1 skips.
Checks: file size (only when the change makes a large file bigger), empty catch blocks,
        added comments in code and tests (rules/ban-comments.md). When code-quality-check.sh sits
        next to this script, staged mode also runs it: nesting, params, function length, magic
        numbers and the rest of its rules. It skips the three checks above for the languages
        this script already covers, so nothing is reported twice.
Exit:  0 ok, 1 violations.
EOF
    exit 0 ;;
esac
SOFT="${FILE_SOFT:-200}"
HARD="${FILE_HARD:-400}"
LEGACY_EXTS='ts+tsx+js+jsx+mjs+cjs+kt+java+py+go+rb+rs+swift+cs+php+scala'
CODE_EXT="\\.(${LEGACY_EXTS//+/|})\$"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
analyzer="$here/code-quality-check.sh"
is_generated_path() {
  local f="$1" base="${1##*/}"
  case "/$f" in
    */generated/*|*/__generated__/*|*/vendor/*) return 0 ;;
  esac
  case "$base" in
    *.d.ts|*.generated.*) return 0 ;;
  esac
  return 1
}
is_skipped_path() {
  local f="$1" base="${1##*/}"
  case "/$f" in
    */test/*|*/tests/*|*/__tests__/*|*/spec/*|*/specs/*|*/__mocks__/*|*/fixtures/*|*/testdata/*|*/e2e/*|*/generated/*|*/__generated__/*) return 0 ;;
  esac
  case "$base" in
    *.test.*|*.spec.*|*_test.*|*_spec.*|test_*|*Test.*|*Tests.*|*.d.ts|*.generated.*) return 0 ;;
  esac
  return 1
}
comment_body() {
  local file="$1" line="$2" body=""
  case "$file" in
    *.py|*.rb)
      [[ "$line" =~ ^[[:space:]]*#! ]] && return 1
      if [[ "$line" =~ ^[[:space:]]*# ]] || [[ "$line" =~ [[:space:]]# ]]; then
        body=$(printf '%s\n' "$line" | sed -E 's/^[^#]*#[[:space:]]*//; s/[[:space:]]+$//')
      else
        return 1
      fi
      ;;
    *.ts|*.tsx|*.js|*.jsx|*.mjs|*.cjs|*.kt|*.java|*.go|*.rs|*.swift|*.cs|*.php|*.scala)
      if [[ "$line" =~ ^[[:space:]]*// ]]; then
        body=$(printf '%s\n' "$line" | sed -E 's|^[[:space:]]*//[[:space:]]*||; s/[[:space:]]+$//')
      elif [[ "$line" =~ ^[[:space:]]*/\* ]]; then
        body=$(printf '%s\n' "$line" | sed -E 's|^[[:space:]]*/\*[[:space:]]*||; s|[[:space:]]*\*/[[:space:]]*$||; s/[[:space:]]+$//')
      elif [[ "$line" =~ ^[[:space:]]*\*([^[:alnum:]_]|$) ]]; then
        body=$(printf '%s\n' "$line" | sed -E 's|^[[:space:]]*\*[[:space:]]*||; s|[[:space:]]*\*/[[:space:]]*$||; s/[[:space:]]+$//')
      elif [[ "$line" =~ \{/\* ]]; then
        body=$(printf '%s\n' "$line" | sed -E 's|.*\{/\*[[:space:]]*||; s|[[:space:]]*\*/\}.*||; s/[[:space:]]+$//')
      elif [[ "$line" =~ [[:space:]]// ]]; then
        local no_url="${line//:\/\//}"
        [[ "$no_url" =~ [[:space:]]// ]] || return 1
        body=$(printf '%s\n' "$line" | sed -E 's|^.*[^:]//[[:space:]]*||; s/[[:space:]]+$//')
      else
        return 1
      fi
      ;;
    *) return 1 ;;
  esac
  printf '%s' "$body"
  return 0
}
comment_allowed() {
  local text="$1"
  [[ "$text" =~ ^ignore([^[:alnum:]_]|$) ]] && return 1
  [[ "$text" =~ ^STATUS: ]] && return 1
  [[ "$text" =~ ^[=\-]{4,} ]] && return 1
  [[ "$text" =~ ^SPDX-License-Identifier: ]] && return 0
  [[ "$text" =~ ^Copyright[[:space:]] ]] && return 0
  [[ "$text" =~ eslint-disable[a-z-]*[[:space:]]+[^[:space:]]+[[:space:]]+[^[:space:]] ]] && return 0
  [[ "$text" =~ @ts-expect-error[[:space:]]+[^[:space:]] ]] && return 0
  [[ "$text" =~ @ts-nocheck[[:space:]]+[^[:space:]] ]] && return 0
  [[ "$text" =~ noqa:[[:space:]]*[^[:space:]]+[[:space:]]+[^[:space:]] ]] && return 0
  [[ "$text" =~ type:[[:space:]]*ignore.*#[[:space:]]*[^[:space:]] ]] && return 0
  [[ "$text" =~ prettier-ignore[[:space:]]+[^[:space:]] ]] && return 0
  return 1
}
[ "${CLEAN_CODE_SKIP:-0}" = "1" ] && { echo "clean-code: skipped (CLEAN_CODE_SKIP=1)"; exit 0; }
diff_awk() {
  cat <<'AWK'
function sep() { printf "%s", "\034" }
function flush(i) {
  if (file == "") return
  printf "%s", file; sep(); printf "%d", added; sep(); printf "%d", removed; sep()
  printf "%d", catch; sep(); printf "%d", n; sep()
  for (i = 0; i < n; i++) { printf "%s", line[i]; sep() }
  file = ""
}
/^\+\+\+ / {
  flush(); path = substr($0, 7); if (path == "/dev/null") next
  file = path; added = removed = catch = n = 0; delete line; next
}
file == "" { next }
/^\+[^+]/ { added++ }
/^-[^-]/ { removed++ }
/^\+/ && !/^\+\+\+/ {
  text = substr($0, 2)
  if (text ~ /catch[[:space:]]*(\([^)]*\))?[[:space:]]*\{[[:space:]]*\}|except[^:]*:[[:space:]]*pass[[:space:]]*$/) catch = 1
  line[n++] = text
}
END { flush() }
AWK
}
DIFF_AWK=$(diff_awk)
report_growth() {
  local f="$1" n
  [ "$cur_add" -gt "$cur_del" ] || return 0
  n=$(wc -l < "$f" | tr -d ' ')
  if [ "$n" -ge "$HARD" ]; then
    echo "[file size] $f is $n lines and this change grows it (hard stop $HARD): extract first"
    failed=1
  elif [ "$n" -gt "$SOFT" ]; then
    echo "[file size] warn: $f is $n lines (target <= $SOFT); prefer extracting what you add"
  fi
}
report_comments() {
  local f="$1" added_line body
  shift
  for added_line in "$@"; do
    body="$(comment_body "$f" "$added_line")" || continue
    comment_allowed "$body" && continue
    echo "[ban comments] $f adds a comment: ${added_line:0:120}"
    echo "  rename or extract it. See ban-comments.md. Allowed: license lines and tool directives with a reason."
    failed=1
  done
}
apply_one() {
  local f="$1"
  shift
  [[ "$f" =~ $CODE_EXT ]] || return 0
  is_generated_path "$f" && return 0
  [ -f "$f" ] || return 0
  if ! is_skipped_path "$f"; then
    report_growth "$f"
    if [ "$cur_catch" -eq 1 ]; then
      echo "[empty catch] $f adds an empty catch/except: call a named ignore helper instead"
      failed=1
    fi
  fi
  report_comments "$f" "$@"
}
read_records() {
  local f add del caught n i line
  while IFS= read -r -d $'\034' f; do
    IFS= read -r -d $'\034' add || return 0
    IFS= read -r -d $'\034' del || return 0
    IFS= read -r -d $'\034' caught || return 0
    IFS= read -r -d $'\034' n || return 0
    added_lines=()
    for ((i = 0; i < n; i++)); do IFS= read -r -d $'\034' line || return 0; added_lines+=("$line"); done
    cur_add=$add; cur_del=$del; cur_catch=$caught
    apply_one "$f" "${added_lines[@]+"${added_lines[@]}"}"
  done
}
if [ "$#" -gt 0 ]; then
  files=("$@")
  diff_args=(diff -U0 HEAD --)
else
  files=()
  while IFS= read -r f; do files+=("$f"); done < <(git -c core.quotepath=off diff --cached --name-only --diff-filter=ACMR)
  diff_args=(diff -U0 --cached --)
fi
failed=0
code_files=()
for f in ${files[@]+"${files[@]}"}; do
  [[ "$f" =~ $CODE_EXT ]] || continue
  is_generated_path "$f" && continue
  [ -f "$f" ] || continue
  code_files+=("$f")
done
if [ ${#code_files[@]} -gt 0 ]; then
  read_records < <(git -c core.quotepath=off "${diff_args[@]}" "${code_files[@]}" | awk "$DIFF_AWK")
fi
if [ "$#" -eq 0 ] && [ -x "$analyzer" ]; then
  legacy_scope="@$LEGACY_EXTS"
  skip_legacy="added-comment$legacy_scope,empty-catch$legacy_scope,file-size$legacy_scope"
  CC_DISABLE="${CC_DISABLE:+$CC_DISABLE,}$skip_legacy" "$analyzer" --staged >/dev/null || failed=1
fi
[ "$failed" -ne 0 ] && echo "clean-code: BLOCKED (see .ai/rules/clean-code.md and ban-comments.md; one-off override: CLEAN_CODE_SKIP=1)"
exit "$failed"
