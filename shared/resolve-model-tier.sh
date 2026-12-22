#!/usr/bin/env bash
set -euo pipefail
usage() {
  cat <<'EOF2'
Usage: resolve-model-tier.sh --tier TIER [--effort EFFORT] [--mode MODE] [--root DIR]
Print the effective tier (and effort when --effort is passed) after mode adjust.
Modes: normal | eco-model | eco-effort | hyper-eco (alias: eco → eco-model).
Mode precedence: --mode, else $AI_MODEL_MODE, else <root>/.ai/model-mode, else normal.
eco-model/eco: tier smart→standard, standard→fast, fast→fast; effort unchanged.
eco-effort: tier unchanged; effort max→xhigh→high→medium→low (low stays).
hyper-eco: both step-downs.
Exit: 0 ok, 2 usage or invalid mode/tier/effort
EOF2
}
tier="" effort="" mode="" root="" effort_set=0
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --root) root="${2:-}"; shift 2 || true ;;
    --tier) tier="${2:-}"; shift 2 || true ;;
    --effort) effort="${2:-}"; effort_set=1; shift 2 || true ;;
    --mode) mode="${2:-}"; shift 2 || true ;;
    *) usage >&2; exit 2 ;;
  esac
done
[ -n "$tier" ] || { usage >&2; exit 2; }
if [ -z "$root" ]; then
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || { usage >&2; exit 2; }
fi
read_mode_file() {
  local f="$1" v
  [ -f "$f" ] || return 1
  v="$(tr -d '[:space:]' <"$f")"
  [ -n "$v" ] || return 1
  printf '%s\n' "$v"
}
raw_mode() {
  local v
  if [ -n "$mode" ]; then printf '%s\n' "$mode"; return; fi
  if [ -n "${AI_MODEL_MODE:-}" ]; then printf '%s\n' "$AI_MODEL_MODE"; return; fi
  if v="$(read_mode_file "$root/.ai/model-mode")"; then printf '%s\n' "$v"; return; fi
  printf 'normal\n'
}
normalize_mode() {
  case "$1" in
    normal) printf 'normal\n' ;;
    eco|eco-model) printf 'eco-model\n' ;;
    eco-effort) printf 'eco-effort\n' ;;
    hyper-eco) printf 'hyper-eco\n' ;;
    *) return 1 ;;
  esac
}
step_tier() {
  case "$1" in
    smart) printf 'standard\n' ;;
    standard) printf 'fast\n' ;;
    fast) printf 'fast\n' ;;
    *) return 1 ;;
  esac
}
step_effort() {
  case "$1" in
    max) printf 'xhigh\n' ;;
    xhigh) printf 'high\n' ;;
    high) printf 'medium\n' ;;
    medium) printf 'low\n' ;;
    low) printf 'low\n' ;;
    *) return 1 ;;
  esac
}
known_tier() {
  case "$1" in smart|standard|fast) return 0 ;; *) return 1 ;; esac
}
known_effort() {
  case "$1" in low|medium|high|xhigh|max) return 0 ;; *) return 1 ;; esac
}
steps_tier() {
  case "$1" in eco-model|hyper-eco) return 0 ;; *) return 1 ;; esac
}
steps_effort() {
  case "$1" in eco-effort|hyper-eco) return 0 ;; *) return 1 ;; esac
}
known_tier "$tier" || { printf 'unknown tier: %s\n' "$tier" >&2; exit 2; }
if [ "$effort_set" -eq 1 ]; then
  known_effort "$effort" || { printf 'unknown effort: %s\n' "$effort" >&2; exit 2; }
fi
raw="$(raw_mode)"
resolved="$(normalize_mode "$raw")" || { printf 'invalid mode: %s\n' "$raw" >&2; exit 2; }
out_tier="$tier"
out_effort="$effort"
if steps_tier "$resolved"; then
  out_tier="$(step_tier "$tier")"
fi
if [ "$effort_set" -eq 1 ] && steps_effort "$resolved"; then
  out_effort="$(step_effort "$effort")"
fi
if [ "$effort_set" -eq 1 ]; then
  printf '%s %s\n' "$out_tier" "$out_effort"
else
  printf '%s\n' "$out_tier"
fi
