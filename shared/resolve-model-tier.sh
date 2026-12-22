#!/usr/bin/env bash
set -euo pipefail
usage() {
  cat <<'EOF2'
Usage: resolve-model-tier.sh --tier TIER [--effort EFFORT] [--mode normal|eco] [--root DIR]
Print the effective tier after eco step-down (and effort when --effort is passed).
Mode precedence: --mode, else $AI_MODEL_MODE, else <root>/.ai/model-mode, else normal.
Eco: smart→standard, standard→fast, fast→fast; fast effort one notch toward low.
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
resolve_mode() {
  local v
  if [ -n "$mode" ]; then printf '%s\n' "$mode"; return; fi
  if [ -n "${AI_MODEL_MODE:-}" ]; then printf '%s\n' "$AI_MODEL_MODE"; return; fi
  if v="$(read_mode_file "$root/.ai/model-mode")"; then printf '%s\n' "$v"; return; fi
  printf 'normal\n'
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
    max|xhigh) printf 'high\n' ;;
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
known_tier "$tier" || { printf 'unknown tier: %s\n' "$tier" >&2; exit 2; }
if [ "$effort_set" -eq 1 ]; then
  known_effort "$effort" || { printf 'unknown effort: %s\n' "$effort" >&2; exit 2; }
fi
resolved="$(resolve_mode)"
case "$resolved" in
  normal|eco) ;;
  *) printf 'invalid mode: %s\n' "$resolved" >&2; exit 2 ;;
esac
out_tier="$tier"
out_effort="$effort"
if [ "$resolved" = eco ]; then
  out_tier="$(step_tier "$tier")"
  if [ "$effort_set" -eq 1 ] && [ "$tier" = fast ]; then
    out_effort="$(step_effort "$effort")"
  fi
fi
if [ "$effort_set" -eq 1 ]; then
  printf '%s %s\n' "$out_tier" "$out_effort"
else
  printf '%s\n' "$out_tier"
fi
