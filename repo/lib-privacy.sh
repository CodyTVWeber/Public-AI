#!/usr/bin/env bash
allow_change_notice() {
  local added line err bad=0
  added="$(added_allow_lines)"
  [ -n "$added" ] || return 0
  { printf '\ncheck-privacy: NOTICE: %s changed. Added entries (reviewer: confirm each is a fake-data test fixture):\n' "$ALLOW_FILE"
    printf '%s\n' "$added" | sed 's/^/    + /'; } >&2
  [ "$strict" = 1 ] || return 0
  while IFS= read -r line; do
    err="$(strict_allow_error "$line")"
    [ -z "$err" ] || { echo "check-privacy: BLOCKED: added $ALLOW_FILE entry '$line': $err" >&2; bad=1; }
  done <<< "$added"
  [ "$bad" = 0 ] || exit 1
}
strict_allow_error() {
  local line="$1"
  case "$line" in
    "$ALLOW_FILE_KEY "*) has_shape_hit "$(allow_entry_path "$line")" || echo "file has no ticket-id or email shape, entry is pointless" ;;
    *) echo "new regex entries are not accepted under --strict; add a '$ALLOW_FILE_KEY <path> # <reason>' entry for a fake-data test fixture" ;;
  esac
}
added_allow_lines() {
  "${source_cmd[@]}" -p -U0 --no-color --no-ext-diff -- "$ALLOW_FILE" 2>/dev/null \
    | grep -E '^\+[^+]' | sed 's/^+//' | grep -Ev '^[[:space:]]*(#|$)' || true
}
has_shape_hit() {
  sed -E "s/$KNOWN_TOKENS//g" "$1" | grep -Eq "$TICKET_RE" || grep -Eqi "$EMAIL_RE" "$1"
}
validate_allow_files() {
  local line err bad=0
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    err="$(allow_entry_error "$line")"
    [ -z "$err" ] || { echo "check-privacy: BLOCKED: $ALLOW_FILE entry '$line': $err" >&2; bad=1; }
  done < <(allow_file_lines)
  [ "$bad" = 0 ] || exit 1
}
allow_entry_error() {
  local line="$1" path
  path="$(allow_entry_path "$line")"
  case "$line" in *" # "?*) ;; *) echo "needs a reason after ' # '"; return ;; esac
  printf '%s' "$path" | grep -Eq '[][*?{}\\]' && { echo "globs are not allowed, name one file"; return; }
  printf '%s' "$path" | grep -Eq '^/|(^|/)\.\.(/|$)' && { echo "path must be relative and stay inside the repo"; return; }
  printf '%s' "$path" | grep -Eq '(^|/)(tests|fixtures)/[^/]+$' || { echo "must be a file under a tests/ or fixtures/ directory"; return; }
  [ -f "$path" ] || echo "not an existing file"
}
allow_files_regex() {
  local line re=""
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    re="$(or_join "$re" "$(allow_entry_path "$line" | sed -E 's/[^A-Za-z0-9_\/-]/\\&/g')")"
  done < <(allow_file_lines)
  [ -z "$re" ] || printf '^(%s):' "$re"
}
or_join() {
  if [ -z "$1" ]; then printf '%s' "$2"; elif [ -z "$2" ]; then printf '%s' "$1"; else printf '%s|%s' "$1" "$2"; fi
}
allow_file_lines() {
  [ -f "$ALLOW_FILE" ] || return 0
  grep -E "^$ALLOW_FILE_KEY[[:space:]]" "$ALLOW_FILE" || true
}
allow_entry_path() {
  printf '%s' "$1" | awk '{ print $2 }'
}
load_local_patterns() {
  local f files=()
  while IFS= read -r f; do files+=("$f"); done < <(existing_pattern_files)
  if [ "${#files[@]}" -eq 0 ]; then
    echo "check-privacy: warning: no local patterns file at $patterns_label; employer and hostname checks are generic only" >&2
    [ "$strict" = 1 ] || return 0
    echo "check-privacy: BLOCKED: --strict needs $patterns_label" >&2
    exit 1
  fi
  for f in "${files[@]}"; do validate_pattern_file "$f"; done
  LOCAL_PATTERN="$(grep -hEv '^[[:space:]]*(#|$)' "${files[@]}")"
}
existing_pattern_files() {
  local f
  for f in "$patterns_file" "$user_patterns_file" "$extra_patterns_file"; do
    [ -z "$f" ] || [ ! -f "$f" ] || printf '%s\n' "$f"
  done
}
validate_pattern_file() {
  local f="$1" p
  while IFS= read -r p; do
    [ -z "$p" ] && continue
    printf '' | grep -E -e "$p" > /dev/null 2>&1
    [ $? -le 1 ] || { echo "check-privacy: BLOCKED: invalid regex in $f" >&2; exit 1; }
  done < <(grep -Ev '^[[:space:]]*(#|$)' "$f")
}
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/lib-privacy-scan.sh"
