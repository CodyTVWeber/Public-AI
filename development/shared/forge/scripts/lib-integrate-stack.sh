DEFAULT_DEPTH=3
STACK=()

add_stack() {
  local part
  local -a parts
  IFS=, read -ra parts <<<"$1"
  for part in "${parts[@]}"; do
    part=$(tr -d '[:space:]' <<<"$part")
    [ -z "$part" ] || STACK+=("$part")
  done
}

discover_stack() {
  local found
  found=$("$here/stack-discover.sh" 2>/dev/null) || return 0
  jq -e '(.stack | length) > 1 and (.forks | length) == 0' <<<"$found" >/dev/null || return 0
  add_stack "$(jq -r '.stack | map(.branch) | join(",")' <<<"$found")"
}

check_depth() {
  case "$1" in
    "" | *[!0-9]* | 0*) die 2 "integrate depth must be a positive integer (got '$1' from $2)" ;;
  esac
}

configured_depth() {
  local value source
  for source in env repo user; do
    value=$("${source}_depth")
    [ -n "$value" ] || continue
    check_depth "$value" "$source config"
    printf '%s' "$value"
    return 0
  done
  printf '%s' "$DEFAULT_DEPTH"
}

env_depth() { printf '%s' "${PIR_INTEGRATE_DEPTH:-}"; }

repo_depth() { read_word "$(git rev-parse --show-toplevel)/.ai/integrate-depth"; }

user_depth() { read_word "${XDG_CONFIG_HOME:-$HOME/.config}/public-ai/integrate-depth"; }

stack_plan() {
  local strategy=$1 bb=$2 depth=$3 base entries deferred
  base=$(jq -r .target <<<"$bb")
  entries=$(stack_entries "$strategy" "$base" "$depth")
  deferred=$(deferred_json "$depth")
  plan_json "$strategy" "$bb" | jq -c --argjson d "$depth" --argjson s "$entries" --argjson x "$deferred" \
    '. + {depth: $d, stack: $s, deferred: $x}'
}

stack_entries() {
  local strategy=$1 below=$2 depth=$3 prior=false branch bb entry count=0
  for branch in "${STACK[@]}"; do
    [ "$count" -lt "$depth" ] || break
    bb=$("$here/branch-behind.sh" --head "$branch" "$below") || exit $?
    entry=$(entry_json "$strategy" "$branch" "$prior" <<<"$bb")
    prior=$(jq -r .needed <<<"$entry")
    printf '%s\n' "$entry"
    below=$(jq -r .head <<<"$bb")
    count=$((count + 1))
  done | jq -sc .
}

entry_json() {
  local warning
  local bb
  bb=$(cat)
  warning=$(rewrite_warning "$1" "$(jq -r .target <<<"$bb")" "$(jq -r .head <<<"$bb")")
  jq -c --arg s "$1" --arg b "$2" --argjson prior "$3" --arg w "$warning" '
    {branch: $b, target: .target, behind: .behind, ahead: .ahead, conflicts: .conflicts,
     needed: ((.behind > 0) or $prior), command: ("git " + $s + " " + .target)}
    + (if $w == "" then {} else {warning: $w} end)' <<<"$bb"
}

deferred_json() {
  local rest=("${STACK[@]:$1}")
  [ "${#rest[@]}" -gt 0 ] || { printf '[]'; return 0; }
  printf '%s\n' "${rest[@]}" | jq -Rsc 'split("\n") | map(select(. != ""))'
}
