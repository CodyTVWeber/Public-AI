#!/usr/bin/env bash
set -uo pipefail

usage() {
  cat <<'EOF'
Usage: lint-docs.sh [BASE]   (default BASE: HEAD; covers staged, unstaged and untracked .md files)
       lint-docs.sh --file PATH   (only PATH, a .md file, against HEAD; same JSON and exit codes)

Enforces rules/docs-current-or-dated.md on changed Markdown:
  historical = basename YYYY-MM-DD-<slug>.md, basename doc-<n>.md, or a YYYY-MM-DD path segment (not under docs/plans/)
  - edited beyond whitespace, deleted, or bad Date:/Id: header
  current = all other .md, including docs/plans/**
  - time-relative wording in added lines
  - plan docs (docs/plans/** or a name with plan): table rows in added lines naming a PR/MR id beside a status
    word (rules/source-of-truth.md); link the PR/MR, never copy its id and state

Env:  DOCS_LINT_SKIP_PATHS  extra ERE of paths to skip (default skips CHANGELOG*, node_modules, docs-current-or-dated.md)
      DOCS_LINT_SKIP=1      skip all checks
Stdout: JSON {violations:[{file,line,rule,detail}]}   Exit: 0 clean, 1 violations, 2 usage, 3 not a git repo
Hook wiring: adapters/<agent>/ (Claude: adapters/claude/lint-docs.sh, PostToolUse on Write|Edit).
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac

FILE=""
if [[ "${1:-}" == --file ]]; then
  [[ $# -eq 2 && -n "$2" ]] || { usage >&2; exit 2; }
  FILE="$2"
fi
if [[ -z "$FILE" ]]; then
  [[ $# -le 1 ]] || { usage >&2; exit 2; }
  [[ "${DOCS_LINT_SKIP:-}" == 1 ]] && { echo '{"violations":[]}'; exit 0; }
  git rev-parse --git-dir >/dev/null 2>&1 || { echo "not a git repo" >&2; exit 3; }
  BASE="${1:-HEAD}"
  git rev-parse --verify --quiet "$BASE^{commit}" >/dev/null || { echo "bad base: $BASE" >&2; exit 2; }
  cd "$(git rev-parse --show-toplevel)"
fi

SKIP_RE='(^|/)(CHANGELOG[^/]*|node_modules/.*)$|(^|/)docs-current-or-dated\.md$'
[[ -n "${DOCS_LINT_SKIP_PATHS:-}" ]] && SKIP_RE="$SKIP_RE|${DOCS_LINT_SKIP_PATHS}"

DATED_BASENAME_RE='^[0-9]{4}-[0-9]{2}-[0-9]{2}-.+\.md$'
DOC_ID_BASENAME_RE='^doc-[1-9][0-9]*\.md$'
FOLDER_DATE_RE='/[0-9]{4}-[0-9]{2}-[0-9]{2}(/|$)'
TERMS='previously|no longer|used to|recently|currently|formerly|newly|soon|as of v[0-9a-z.]+|as of version|was changed|we switched|has been (renamed|replaced|changed|removed|deprecated)|now (supports|uses|requires|returns)|update:'
TERM_AWK_RE="(^|[^a-z0-9])($TERMS)([^a-z0-9]|$)"
PLAN_DOC_RE='(^|/)docs/plans/|(^|/)[^/]*plan[^/]*\.md$'
REF_AWK_RE='(^|[^a-z0-9])(pr|mr|pull request|merge request) ?#?[0-9]+|(^|[^a-z0-9&])[!#][0-9]+([^a-z0-9-]|$)|/(pull|merge_requests)/[0-9]+'
STATUS_AWK_RE='(^|[^a-z0-9])(open|opened|merged|closed|blocked|draft|approved|green|red|passing|failing|in review|in progress|done|ready)([^a-z0-9]|$)'

violations=()

add_violation() {
  violations+=("$(jq -cn --arg f "${1%:*}" --argjson l "${1##*:}" --arg r "$2" --arg d "$3" '{file:$f,line:$l,rule:$r,detail:$d}')")
}

is_current_plans() {
  [[ "$1" =~ ^docs/plans/ ]]
}

historical_kind() {
  local path="$1" base="${1##*/}"
  is_current_plans "$path" && { echo current; return 0; }
  [[ "$base" =~ $DATED_BASENAME_RE ]] && { echo dated-basename; return 0; }
  [[ "$base" =~ $DOC_ID_BASENAME_RE ]] && { echo doc-id; return 0; }
  [[ "$path" =~ $FOLDER_DATE_RE ]] && { echo dated-folder; return 0; }
  echo current
}

folder_date_of() {
  local path="$1"
  [[ "$path" =~ /([0-9]{4}-[0-9]{2}-[0-9]{2})(/|$) ]] && echo "${BASH_REMATCH[1]}"
}

doc_id_of() {
  local base="${1##*/}"
  [[ "$base" =~ ^doc-([1-9][0-9]*)\.md$ ]] && echo "${BASH_REMATCH[1]}"
}

header_line() {
  local key="$1" file="$2"
  head -n 10 "$file" | grep -E "^${key}: " | head -n 1 | sed -E "s/^${key}: //; s/[[:space:]]+$//"
}

check_dated_basename_header() {
  local file="$1" base expected
  base="${file##*/}"
  expected="${base:0:10}"
  check_date_header "$file" "$expected"
}

check_date_header() {
  local file="$1" expected="$2" found
  found="$(header_line Date "$file")"
  if [[ -z "$found" ]]; then
    add_violation "$file:1" "dated-doc-missing-date" "add a 'Date: $expected' line in the first 10 lines"
  elif [[ "$found" != "$expected" ]]; then
    add_violation "$file:1" "dated-doc-date-mismatch" "header $found, expected $expected"
  fi
}

check_doc_id_header() {
  local file="$1" expected
  expected="$(doc_id_of "$file")"
  local found
  found="$(header_line Id "$file")"
  if [[ -z "$found" ]]; then
    add_violation "$file:1" "dated-doc-missing-id" "add an 'Id: $expected' line in the first 10 lines"
  elif [[ "$found" != "$expected" ]]; then
    add_violation "$file:1" "dated-doc-id-mismatch" "header Id: $found, filename id $expected"
  fi
}

historical_whitespace_edit() {
  [[ -z "$(git diff -w --ignore-blank-lines "$BASE" -- "$1")" ]]
}

check_historical_status() {
  local status="$1" path="$2" kind="$3"
  case "$status" in
    M) historical_whitespace_edit "$path" || add_violation "$path:1" "dated-doc-edited" "historical docs are immutable; write a new historical doc that supersedes this one" ;;
    D) add_violation "$path:1" "dated-doc-deleted" "historical docs are kept" ;;
    A)
      case "$kind" in
        dated-basename) check_dated_basename_header "$path" ;;
        dated-folder) check_date_header "$path" "$(folder_date_of "$path")" ;;
        doc-id) check_doc_id_header "$path" ;;
      esac
      ;;
  esac
}

scan_current_lines() {
  local file="$1" lines
  lines="$(cat)"
  report_matches "$file" current-doc-time-relative < <(awk -F'\t' -v re="$TERM_AWK_RE" '{ if (match(tolower($2), re)) print $1 "\t" $2 }' <<<"$lines")
  [[ "$file" =~ $PLAN_DOC_RE ]] || return 0
  report_matches "$file" plan-table-copied-status < <(awk -F'\t' -v ref="$REF_AWK_RE" -v st="$STATUS_AWK_RE" '
    { t = tolower($2) }
    t ~ /^[ \t]*\|/ && match(t, ref) && match(t, st) { print $1 "\t" $2 }' <<<"$lines")
}

report_matches() {
  local file="$1" rule="$2" line text
  while IFS=$'\t' read -r line text; do
    [[ -z "$line" ]] && continue
    add_violation "$file:$line" "$rule" "$(printf '%s' "$text" | cut -c1-120)"
  done
}

added_lines_of() {
  git diff -U0 --no-color "$BASE" -- "$1" | awk '
    /^@@/ { match($0, /\+[0-9]+/); n = substr($0, RSTART + 1, RLENGTH - 1) + 0; next }
    /^\+\+\+/ { next }
    /^\+/ { printf "%d\t%s\n", n, substr($0, 2); n++ }
  '
}

all_lines_of() {
  awk '{ printf "%d\t%s\n", NR, $0 }' "$1"
}

check_tracked() {
  local status="$1" path="$2" kind
  [[ "$path" == *.md ]] || return 0
  [[ "$path" =~ $SKIP_RE ]] && return 0
  kind="$(historical_kind "$path")"
  if [[ "$kind" != current ]]; then
    check_historical_status "$status" "$path" "$kind"
    return 0
  fi
  case "$status" in
    A|M) scan_current_lines "$path" < <(added_lines_of "$path") ;;
  esac
}

check_untracked() {
  local path="$1" kind
  [[ "$path" =~ $SKIP_RE ]] && return 0
  kind="$(historical_kind "$path")"
  if [[ "$kind" != current ]]; then
    case "$kind" in
      dated-basename) check_dated_basename_header "$path" ;;
      dated-folder) check_date_header "$path" "$(folder_date_of "$path")" ;;
      doc-id) check_doc_id_header "$path" ;;
    esac
    return 0
  fi
  scan_current_lines "$path" < <(all_lines_of "$path")
}

report_and_exit() {
  if [[ ${#violations[@]} -eq 0 ]]; then
    echo '{"violations":[]}'
    exit 0
  fi
  printf '%s\n' "${violations[@]}" | jq -sc '{violations: .}'
  exit 1
}

run_file() {
  local dir top rel status
  [[ "$FILE" == *.md ]] || return 0
  dir="$(cd "$(dirname "$FILE")" 2>/dev/null && pwd -P)" || return 0
  top="$(git -C "$dir" rev-parse --show-toplevel 2>/dev/null)" || return 0
  rel="${dir#"$top"}"
  rel="${rel#/}"
  rel="${rel:+$rel/}$(basename "$FILE")"
  cd "$top" || return 0
  BASE=HEAD
  git rev-parse --verify --quiet HEAD >/dev/null || return 0
  status="$(git diff --name-status --no-renames HEAD -- "$rel" | cut -f1)"
  if [[ -n "$status" ]]; then
    check_tracked "$status" "$rel"
  elif [[ -n "$(git ls-files --others --exclude-standard -- "$rel")" ]]; then
    check_untracked "$rel"
  fi
}

if [[ -n "$FILE" ]]; then
  run_file
  report_and_exit
fi

while IFS=$'\t' read -r status path; do
  [[ -z "$path" ]] && continue
  check_tracked "$status" "$path"
done < <(git diff --name-status --no-renames "$BASE" | awk -F'\t' '{ print $1 "\t" $2 }')

while IFS= read -r path; do
  [[ -z "$path" ]] && continue
  check_untracked "$path"
done < <(git ls-files --others --exclude-standard -- '*.md')

report_and_exit