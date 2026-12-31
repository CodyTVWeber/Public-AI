#!/usr/bin/env bash

NO_GROUPS='{"ecosystem":null,"groups":[],"module":null}'

extract_groups() {
  local cleaned="$tmp/groups.log" eco groups module=""
  clean_log "$1" >"$cleaned"
  for eco in maven pytest js; do
    groups="$("${eco}_groups" "$cleaned")"
    [[ -n "$groups" ]] || continue
    [[ "$eco" != maven ]] || module="$(maven_module "$cleaned")"
    groups_document "$eco" "$groups" "$module"
    return 0
  done
  printf '%s\n' "$NO_GROUPS"
}

groups_document() {
  jq -n --arg e "$1" --arg g "$2" --arg m "$3" '{
    ecosystem: (if $e == "" then null else $e end),
    groups: ($g | split("\n") | map(select(. != ""))),
    module: (if $m == "" or $m == "." then null else $m end)
  }'
}

maven_groups() {
  awk '
    FNR == NR { full[NR] = $0; print; next }
    { if (!covered($0)) print }
    function covered(name,   i) {
      for (i in full) if (full[i] == name || substr(full[i], length(full[i]) - length(name)) == "." name) return 1
      return 0
    }' <(maven_surefire_classes "$1") <(maven_summary_classes "$1") | awk '!seen[$0]++'
}

maven_surefire_classes() {
  grep -E '<<< (FAILURE|ERROR)!.* -+ in ' "$1" | sed -E 's/.* -+ in ([A-Za-z0-9_.$]+).*/\1/' || true
}

maven_summary_classes() {
  sed -nE 's/^\[ERROR\] {2,}(([a-z][a-z0-9_]*\.)*[A-Z][A-Za-z0-9_$]*)\.[A-Za-z_][A-Za-z0-9_$]*([^A-Za-z0-9_$.].*)?$/\1/p' "$1"
}

maven_module() {
  local dirs
  dirs="$(maven_module_dirs "$1")"
  [[ -n "$dirs" && "$(wc -l <<<"$dirs" | tr -d ' ')" -eq 1 ]] || return 0
  relative_to_repo "$dirs"
}

maven_module_dirs() {
  { grep -oE '[^[:space:]]+/target/(surefire|failsafe)-reports' "$1" || true; } | sed -E 's#/target/.*$##' | sort -u
}

relative_to_repo() {
  case "$1" in
    "$repo") echo "." ;;
    "$repo"/*) echo "${1#"$repo"/}" ;;
    /*) echo "" ;;
    *) echo "$1" ;;
  esac
}

pytest_groups() {
  { grep -E '^FAILED ' "$1" || true; } | sed -E -e 's/^FAILED //' -e 's/ - .*$//' | awk '!seen[$0]++'
}

js_groups() {
  sed -nE 's/^[[:space:]]*FAIL[[:space:]]+([^[:space:]:]+\.[A-Za-z]+)([[:space:]].*)?$/\1/p' "$1" | awk '!seen[$0]++'
}

env_hints() {
  local cleaned="$tmp/hints.log" id
  clean_log "$1" >"$cleaned"
  for id in java_version cloud_region registry_auth command_not_found; do
    { grep -Eq "$(hint_pattern "$id")" "$cleaned" && hint_text "$id"; } || true
  done | jq -R . | jq -sc .
}

hint_text() {
  case "$1" in
    java_version) echo 'java_version: installed JDK is older than the project requires; likely environmental, not code' ;;
    cloud_region) echo 'cloud_region: no cloud region configured for the SDK; likely environmental, not code' ;;
    registry_auth) echo 'registry_auth: package registry rejected credentials (401); likely environmental, not code' ;;
    command_not_found) echo 'command_not_found: a tool the run needs is not installed or not on PATH; likely environmental, not code' ;;
  esac
}

hint_pattern() {
  case "$1" in
    java_version) echo 'UnsupportedClassVersionError|class file version [0-9.]+|invalid (target|source) release|release version [0-9]+ not supported|requires (Java|JDK) [0-9]+|compiled by a more recent version of the Java' ;;
    cloud_region) echo 'Unable to load region|Unable to find a region' ;;
    registry_auth) echo 'E401|ERR_PNPM_FETCH_401|Return code is: 401|Could not transfer artifact.*(401|Unauthorized)|Could not resolve dependencies.*401|401 Unauthorized.*(registry|repository|index)' ;;
    command_not_found) echo 'command not found|spawn [^ ]+ ENOENT|^(sh|bash): ([0-9]+: )?[^ ]+: not found$' ;;
  esac
}
