#!/usr/bin/env bash

report_failure() {
  local out bf
  G_JSON="$(extract_groups "$2")"
  NCMD="$(narrow_command "$CMD" "$G_JSON" || true)"
  [[ -z "$NCMD" ]] || state_write "$G_JSON"
  out="$(failure_json "$1" "$2" "$3")"
  if [[ -n "$base" ]]; then
    resolve_base
    bf="$(base_fields "$2")"
    out="$(jq -c --argjson b "$bf" '. + $b' <<<"$out")"
  fi
  jq . <<<"$out"
  exit 1
}

passed_json() {
  jq -n --arg c "$1" --arg s "$SOURCE" --arg t "$(tail_of "$2")" --arg sc "$3" \
    '{status: "passed", command: $c, source: $s, log_tail: $t, scope: $sc}'
}

failure_json() {
  local narrowed=false
  [[ "$3" != failed-groups ]] || narrowed=true
  jq -n --arg c "$1" --arg s "$SOURCE" --arg t "$(tail_of "$2")" --arg sc "$3" \
    --argjson g "$(jq -c .groups <<<"$G_JSON")" --argjson h "$(env_hints "$2")" --argjson n "$narrowed" '
    {status: "failed", command: $c, source: $s, log_tail: $t, scope: $sc, failed_groups: $g, env_hints: $h}
    + (if $n then {full_run_required: true} else {} end)'
}

tail_of() { clean_log "$1" | tail -n 40; }

resolve_base() {
  BASE_SHA="$(git -C "$repo" rev-parse --verify --quiet "${base}^{commit}")" || die "base ref not found: $base"
}

base_fields() {
  local base_log="$tmp/base.log" base_rc=0 base_status="passed"
  base_clone
  run_in "$tmp/base" "$base_log" "${NCMD:-$CMD}" || base_rc=$?
  [[ $base_rc -eq 0 ]] || base_status="failed"
  failure_items "$1" "$tmp/head.fail"
  failure_items "$base_log" "$tmp/base.fail"
  jq -n --arg b "$base" --arg bs "$base_status" --argjson f "$(failure_flags)" '
    ($f | map(select(.pre_existing | not)) | length) as $new
    | {
        base: $b, base_status: $bs,
        pre_existing: ($bs == "failed" and ($f | length) > 0 and $new == 0),
        new_failures: $new,
        failures: $f
      }'
}

base_clone() {
  git clone -q --local --no-checkout "$repo" "$tmp/base"
  git -C "$tmp/base" checkout -q --detach "$BASE_SHA"
  [[ -d "$repo/node_modules" ]] && ln -s "$repo/node_modules" "$tmp/base/node_modules"
  return 0
}

failure_items() {
  if [[ -n "$NCMD" ]]; then
    extract_groups "$1" | jq -r '.groups[]' >"$2"
  else
    failure_lines "$1" >"$2"
  fi
}

failure_flags() {
  local line flag
  while IFS= read -r line; do
    if grep -Fxq -- "$line" "$tmp/base.fail"; then flag=true; else flag=false; fi
    jq -nc --arg l "$line" --argjson p "$flag" '{line: $l, pre_existing: $p}'
  done <"$tmp/head.fail" | jq -s '.[:40]'
}
