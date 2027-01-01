#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: tier-depth.sh [base-ref] [-h|--help]
       tier-depth.sh --files <path>...

One pipeline depth from classify-tier plus fast-track (shared/tier-depth.md).
fast = fast-track eligible; else depth equals the risk tier.
Prints JSON {depth,tier,changePath,eligible,...} then Depth: fast|low|medium|high.
Exit: 0 evaluated, 2 usage, 3 no base ref.
EOF
}

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
args=()
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --files) args+=(--files); shift; while [ $# -gt 0 ]; do args+=("$1"); shift; done ;;
    -*) usage >&2; exit 2 ;;
    *) args+=("$1"); shift ;;
  esac
done

out="$("$here/fast-track.sh" ${args[@]+"${args[@]}"})"
json="$(printf '%s\n' "$out" | head -n 1)"
trailer="$(printf '%s\n' "$out" | awk '/^Change-Path:/{print; exit}')"
eligible="$(printf '%s' "$json" | jq -r .eligible)"
tier="$(printf '%s' "$json" | jq -r .tier)"
changePath="$(printf '%s' "$json" | jq -r .changePath)"
if [ "$eligible" = true ]; then depth=fast; else depth="$tier"; fi
printf '%s' "$json" | jq -c --arg depth "$depth" --arg changePath "$changePath" \
  '. + {depth:$depth,changePath:$changePath}'
printf 'Depth: %s\n' "$depth"
[ -n "$trailer" ] && printf '%s\n' "$trailer"
exit 0
