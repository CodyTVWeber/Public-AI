#!/usr/bin/env bash
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
state="$here/pir-state.sh"
resolve_tier="$(cd "$here/../../../.." && pwd)/shared/resolve-model-tier.sh"
source "$here/lib-profiles.sh"

main() {
  ARGS=("$@")
  case "${ARGS[0]:-}" in -h|--help) usage; exit 0 ;; esac
  parse_args
  resolve_profile
  init_state
  count_round
  "$state" set --state-root "$state_dir" "implementer_id=$P_ID" "reasoning_effort=$P_EFFORT" >/dev/null
  state_dir="$(cd "$state_dir" && pwd)"
  out_json="${state_dir}/${tag}.json"
  err_log="${state_dir}/${tag}.stderr.log"
  V_model="$P_MODEL" V_turns="${MAX_TURNS:-80}" V_file="$prompt_file" V_prompt="$(cat "$prompt_file")"
  run_attempt
}

parse_args() {
  cmd="${ARGS[0]:-}" state_dir="${ARGS[1]:-}" prompt_file="${ARGS[2]:-}" profile="${ARGS[3]:-}"
  if [[ -z "$cmd" || -z "$state_dir" || -z "$prompt_file" || -z "$profile" ]]; then
    usage
    exit 2
  fi
  case "$cmd" in
    launch) ;;
    resume) [[ -n "${ARGS[4]:-}" ]] || { echo "session id required for resume" >&2; exit 2; } ;;
    *) echo "Unknown command: $cmd" >&2; exit 2 ;;
  esac
  [[ -f "$prompt_file" ]] || { echo "Prompt file not found: $prompt_file" >&2; exit 2; }
}

eco_tier_alias() {
  case "$1" in
    smart|strong) printf 'smart\n' ;;
    standard) printf 'standard\n' ;;
    fast|cheap) printf 'fast\n' ;;
    *) return 1 ;;
  esac
}

apply_eco_tier() {
  local mapped root pair out_tier out_effort
  mapped="$(eco_tier_alias "$1")" || { printf '%s\n' "$1"; return; }
  root="$(cd "$(dirname "$resolve_tier")/.." && pwd)"
  pair="$("$resolve_tier" --tier "$mapped" --effort medium --root "$root")" || exit 2
  out_tier="${pair%% *}"
  out_effort="${pair##* }"
  if [[ "$out_tier" == fast && "$out_effort" == low ]]; then
    printf 'fast-low\n'
  else
    printf '%s\n' "$out_tier"
  fi
}

resolve_profile() {
  local want
  want="$(apply_eco_tier "$profile")"
  select_profile "$want" || {
    tier_known "$want" || tier_known "$profile" || {
      echo "Unknown profile: $profile (see references/implementers.md)" >&2
      exit 2
    }
    echo "No CLI installed for tier $want" >&2
    exit 127
  }
  if ! command -v "$P_CLI" >/dev/null 2>&1; then
    echo "CLI not found for profile $profile: $P_CLI" >&2
    exit 127
  fi
  load_cli_templates
}

init_state() {
  [[ ! -f "$state_dir/state.json" ]] || return 0
  local topic
  topic="$(basename "$state_dir")"
  local cap
  cap="${PIR_MAX_ROUNDS:-$("$here/plan-implement-review_defaults.sh" --max-rounds)}"
  "$state" init --topic "${topic#pir-}" --state-root "$state_dir" --max-rounds "$cap" >/dev/null
}

count_round() {
  if [[ "${PIR_VERIFY_ROUND:-}" == 1 ]]; then
    "$state" inc-verify-round --state-root "$state_dir" >/dev/null
    round="$("$state" get verify_round --state-root "$state_dir")"
    tag="verify-round${round}"
  else
    "$state" inc-round --state-root "$state_dir" >/dev/null
    round="$("$state" get round --state-root "$state_dir")"
    tag="implement-round${round}"
  fi
}

run_attempt() {
  local rc=0 sid
  if [[ "$cmd" == launch ]]; then
    run_launch "${ARGS[4]:-}" "${ARGS[5]:-}" || rc=$?
  else
    run_resume "${ARGS[4]}" "${ARGS[5]:-}" || rc=$?
  fi
  sid="$(extract_session_id "$out_json")"
  [[ -z "$sid" ]] || save_session "$sid"
  report "$rc"
  if [[ $rc -ne 0 ]]; then
    echo "implementer CLI exited $rc; see $err_log" >&2
    exit 1
  fi
}

run_launch() {
  local sid
  sid="$(uuidgen | tr '[:upper:]' '[:lower:]')"
  save_session "$sid"
  V_sid="$sid" V_worktree="${1:-}" V_worktree_ref="${2:-}"
  build_command "$T_BASE $T_LAUNCH"
  "${CMD[@]}" >"$out_json" 2>"$err_log"
}

run_resume() {
  save_session "$1"
  V_sid="$1" V_cwd="${2:-.}"
  build_command "$T_BASE $T_RESUME"
  (cd "$V_cwd" && "${CMD[@]}" >"$out_json" 2>"$err_log")
}

report() {
  jq -n \
    --argjson round "$round" \
    --arg profile "$P_ID" \
    --arg model "$P_MODEL" \
    --arg session_id "$("$state" get session_id --state-root "$state_dir")" \
    --argjson exit_code "$1" \
    --arg out "$out_json" \
    --arg err "$err_log" \
    '{round: $round, profile: $profile, model: $model, session_id: $session_id, exit_code: $exit_code, out: $out, err: $err}'
}

save_session() {
  "$state" set --state-root "$state_dir" "session_id=$1" >/dev/null
}

extract_session_id() {
  jq -r '.sessionId // .session_id // .uuid // empty' "$1" 2>/dev/null || true
}

usage() {
  cat >&2 <<'USAGE'
Usage:
  run-implementer.sh launch <state-dir> <prompt-file> <profile> [worktree-name] [worktree-ref]
  run-implementer.sh resume <state-dir> <prompt-file> <profile> <session-id> [cwd]
Fallback for hosts without subagents; prefer a connected background agent (see plan-implement-review.md).
Profile: a tier (smart, standard, fast, fast-low; legacy strong, cheap, cheap-low) or a profile id/alias. Table: references/implementer-profiles.psv.
A tier picks the first row whose CLI exists. Model modes (`AI_MODEL_MODE` / `.ai/model-mode`): eco-model/eco/hyper-eco step a tier down; eco-effort/hyper-eco map fast→fast-low; an explicit profile id is unchanged. Columns and tiers: references/implementers.md.
Order: validate args and profile, check the CLI exists, then count the round via pir-state.sh.
A bad profile or a missing CLI never burns a round. Each launch/resume is one implement attempt;
exit 3 when that pool is spent (no extra attempt, CLI not started).
State: <state-dir>/state.json via pir-state.sh (round, verify_round, implementer_id, session_id, reasoning_effort).
Env: PIR_MAX_ROUNDS (init only, default 3), PIR_VERIFY_ROUND=1 (count against max_verify_rounds),
MAX_TURNS (default 80), PIR_EXTRA_ARGS (replaces the profile's effort args).
Stdout: JSON {round, profile, model, session_id, exit_code, out, err}.
Exit: 0 ok, 1 implementer CLI failed, 2 usage/unknown profile, 3 rounds spent, 127 CLI missing
USAGE
}

main "$@"
