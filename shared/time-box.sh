#!/usr/bin/env bash
set -euo pipefail
usage() {
  cat <<'EOF2'
Usage: time-box.sh start LOG STEP
       time-box.sh end LOG STEP CAUSE [--harness SECONDS]
start: stamp `date +%s` for STEP beside LOG; a rerun (resumed brief) restamps.
end: append `<UTC> · STEP · <minutes> · CAUSE` to LOG.
  --harness SECONDS: log the harness figure instead of the stamp (lead).
  No stamp and no --harness: minutes = Not verified.
Run `start` as the first tool call of every brief, resumes included, before reading
the plan or sources: a resume's old stamp is stale.
<minutes> comes from this script or the harness duration, never an estimate or hand
arithmetic. Lead: a figure far from the harness duration -> end ... --harness SECONDS.
CAUSE: a short free word for where the time went, e.g. slow tool, full suite, wait,
retry, missing doc, permission prompt, env setup. "none", "n/a", "-" are refused.
Exit: 0 ok, 2 usage (including a refused cause)
EOF2
}
mode="${1:-}"
case "$mode" in -h|--help) usage; exit 0 ;; start|end) shift ;; *) usage >&2; exit 2 ;; esac
log="${1:-}" step="${2:-}"
[ -n "$log" ] && [ -n "$step" ] || { usage >&2; exit 2; }
shift 2
stamp_dir="$(dirname "$log")/.time-box"
slug="$(printf '%s' "$step" | tr -c 'A-Za-z0-9\n' '_')"
stamp="$stamp_dir/$slug"
if [ "$mode" = start ]; then
  mkdir -p "$stamp_dir"
  date +%s | tee "$stamp"
  exit 0
fi
cause="${1:-}"
[ -n "$cause" ] || { usage >&2; exit 2; }
case "$(printf '%s' "$cause" | tr '[:upper:]' '[:lower:]')" in
  none|n/a|na|-|unknown|tbd) echo "time-box: name the cause (where the time went), not \"$cause\"" >&2; exit 2 ;;
esac
shift
harness=""
while [ $# -gt 0 ]; do
  case "$1" in
    --harness) harness="${2:-}"; shift 2 || true ;;
    *) usage >&2; exit 2 ;;
  esac
done
now="$(date +%s)"
secs=""
if [ -n "$harness" ]; then
  secs="$harness"
elif [ -f "$stamp" ]; then
  secs=$((now - $(cat "$stamp")))
fi
if [ -n "$secs" ]; then
  minutes="$(awk -v s="$secs" 'BEGIN { printf "%.1f", s / 60 }')"
else
  minutes="Not verified"
fi
mkdir -p "$(dirname "$log")"
line="$(date -u +%Y-%m-%dT%H:%M:%SZ) · $step · $minutes · $cause"
printf '%s\n' "$line" >> "$log"
printf '%s\n' "$line"
