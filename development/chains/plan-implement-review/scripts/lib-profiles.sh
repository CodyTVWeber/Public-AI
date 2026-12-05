#!/usr/bin/env bash

profiles_file="${profiles_file:-$(cd "$(dirname "${BASH_SOURCE[0]}")/../references" && pwd)/implementer-profiles.psv}"

select_profile() {
  local want="$1" kind ids tiers cli model effort effort_args by_tier=""
  while IFS='|' read -r kind ids tiers cli model effort effort_args; do
    [[ "$kind" == profile ]] || continue
    if has_word "$ids" "$want"; then
      P_ID="$want" P_CLI="$cli" P_MODEL="$model" P_EFFORT="$effort" P_EFFORT_ARGS="$effort_args"
      return 0
    fi
    if [[ -z "$by_tier" ]] && has_word "$tiers" "$want" && command -v "$cli" >/dev/null 2>&1; then
      by_tier="$ids|$cli|$model|$effort|$effort_args"
    fi
  done <"$profiles_file"
  [[ -n "$by_tier" ]] || return 1
  IFS='|' read -r P_ID P_CLI P_MODEL P_EFFORT P_EFFORT_ARGS <<<"$by_tier"
  P_ID="${P_ID%%,*}"
}

tier_known() {
  local kind ids tiers
  while IFS='|' read -r kind ids tiers _; do
    [[ "$kind" == profile ]] && has_word "$tiers" "$1" && return 0
  done <"$profiles_file"
  return 1
}

has_word() {
  local list="$1" word="$2" item
  local IFS=,
  for item in $list; do
    [[ "$item" == "$word" ]] && return 0
  done
  return 1
}

load_cli_templates() {
  local kind name base launch resume
  while IFS='|' read -r kind name base launch resume; do
    if [[ "$kind" == cli && "$name" == "$P_CLI" ]]; then
      T_BASE="$base" T_LAUNCH="$launch" T_RESUME="$resume"
      return 0
    fi
  done <"$profiles_file"
  return 1
}

build_command() {
  local template="$1" word piece words extra
  CMD=()
  read -r -a words <<<"$template"
  for word in "${words[@]}"; do
    if [[ "$word" == "{effort_args}" ]]; then
      read -r -a extra <<<"${PIR_EXTRA_ARGS:-$P_EFFORT_ARGS}" || true
      CMD+=(${extra[@]+"${extra[@]}"})
    elif piece="$(fill_word "$word")"; then
      CMD+=("$piece")
    fi
  done
}

fill_word() {
  local word="$1" key slot value
  for key in model turns sid file cwd prompt worktree worktree_ref; do
    [[ "$word" == *"{$key}"* ]] || continue
    slot="V_$key"
    value="${!slot:-}"
    [[ -n "$value" ]] || return 1
    word="${word%%\{$key\}*}$value${word#*\{$key\}}"
  done
  printf '%s\n' "$word"
}
