#!/usr/bin/env bash

STATE_NAME="regression-gate-failed.json"

state_path() { printf '%s/%s' "$git_dir" "$STATE_NAME"; }

state_clear() { rm -f "$(state_path)"; }

state_write() {
  jq -n --arg c "$CMD" --arg s "$SOURCE" --arg sha "$(git -C "$repo" rev-parse HEAD)" --argjson g "$1" \
    '{command: $c, groups: $g.groups, module: $g.module, sha: $sha, ecosystem: $g.ecosystem, source: $s}' \
    >"$(state_path)"
}

state_matches_command() {
  local f
  f="$(state_path)"
  [[ -f "$f" ]] && [[ "$(jq -r .command "$f")" == "$CMD" ]]
}

narrow_from_state() {
  local f
  f="$(state_path)"
  [[ -f "$f" ]] || return 1
  narrow_command "$(jq -r .command "$f")" "$(cat "$f")"
}

narrow_command() {
  case "$(jq -r '.ecosystem // ""' <<<"$2")" in
    maven) narrow_maven "$1" "$2" ;;
    js) narrow_js "$1" "$2" ;;
    pytest) narrow_pytest "$1" "$2" ;;
    *) return 1 ;;
  esac
}

narrow_maven() {
  local seg classes module
  seg="$(chain_segment "$1" '^(mvn|\./mvnw)( |$)')" || return 1
  classes="$(printf '%q' "$(jq -r '.groups | join(",")' <<<"$2")")"
  module="$(jq -r '.module // ""' <<<"$2")"
  seg="$seg -Dtest=$classes -Dsurefire.failIfNoSpecifiedTests=false"
  seg="$seg -Dit.test=$classes -Dfailsafe.failIfNoSpecifiedTests=false"
  [[ -z "$module" ]] || seg="$seg -pl $(printf '%q' "$module")"
  printf '%s' "$seg"
}

narrow_js() {
  local seg
  seg="$(chain_segment "$1" '^(pnpm|npm|yarn)( run)? test$')" || return 1
  printf '%s test -- %s' "${seg%% *}" "$(quoted_list "$2")"
}

narrow_pytest() {
  chain_segment "$1" '^pytest( |$)' >/dev/null || return 1
  printf 'pytest %s' "$(quoted_list "$2")"
}

chain_segment() {
  local seg found=""
  while IFS= read -r seg; do
    [[ "$seg" =~ $2 ]] && found="$seg"
  done < <(sed 's/ && /\n/g' <<<"$1")
  [[ -n "$found" ]] || return 1
  printf '%s' "$found"
}

quoted_list() {
  local item out=""
  while IFS= read -r item; do
    out="${out:+$out }$(printf '%q' "$item")"
  done < <(jq -r '.groups[]' <<<"$1")
  printf '%s' "$out"
}
