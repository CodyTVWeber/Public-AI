#!/usr/bin/env bash
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
resolve="$here/resolve-model-tier.sh"
usage() {
  cat <<'EOF2'
Usage: check-min-tier.sh [--root DIR]
       check-min-tier.sh --skill NAME --tier TIER [--role ROLE] [--mode MODE] [--root DIR]
Validate: every SKILL.md frontmatter min-tier is a tier (fast, standard, smart)
or a flow map of role: tier, e.g. {orchestrator: standard, worker: fast}.
Floor: exit 1 when TIER is below the skill's min-tier (for ROLE when a map).
Modes: normal | eco-model | eco-effort | hyper-eco (alias: eco → eco-model).
eco-model/eco/hyper-eco step the skill floor down one tier before the compare
(smart→standard, standard→fast, fast→fast). eco-effort and normal leave the floor.
Mode: --mode, else $AI_MODEL_MODE, else <root>/.ai/model-mode, else normal.
Skill without min-tier: no floor, exit 0. Map without --role, or unknown role: exit 2.
Exit: 0 ok, 1 invalid or below floor, 2 usage
EOF2
}
root="" skill="" tier="" role="" mode=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --root) root="${2:-}"; shift 2 || true ;;
    --skill) skill="${2:-}"; shift 2 || true ;;
    --tier) tier="${2:-}"; shift 2 || true ;;
    --role) role="${2:-}"; shift 2 || true ;;
    --mode) mode="${2:-}"; shift 2 || true ;;
    *) usage >&2; exit 2 ;;
  esac
done
if [ -z "$root" ]; then
  root="$(git rev-parse --show-toplevel 2>/dev/null)" || { usage >&2; exit 2; }
fi
rank() {
  case "$1" in fast) echo 1 ;; standard) echo 2 ;; smart) echo 3 ;; *) echo 0 ;; esac
}
frontmatter_field() {
  awk -v key="$2" '
    /^---$/ { depth++; next }
    depth == 1 && index($0, key ":") == 1 { sub("^" key ":[[:space:]]*", ""); print; exit }
    depth >= 2 { exit }
  ' "$1"
}
skill_name() {
  local n
  n="$(frontmatter_field "$1" name | tr -d "\"' ")"
  [ -n "$n" ] || n="$(basename "$(dirname "$1")")"
  printf '%s' "$n"
}
parse_floor() {
  local v="$1"
  v="${v//[\"\' ]/}"
  case "$v" in
    \{*\}) v="${v#\{}"; v="${v%\}}"; printf '%s\n' "$v" | tr ',' '\n' | sed 's/:/ /' ;;
    *) printf '* %s\n' "$v" ;;
  esac
}
skill_files() {
  find "$root" -name SKILL.md -not -path '*/.*' -not -path '*/node_modules/*' | sort
}
validate() {
  local bad=0 f raw pairs r t
  while IFS= read -r f; do
    raw="$(frontmatter_field "$f" min-tier)"
    [ -n "$raw" ] || continue
    pairs="$(parse_floor "$raw")"
    while read -r r t; do
      if [ -z "$t" ] || [ "$(rank "$t")" -eq 0 ] || ! [[ "$r" =~ ^([a-z][a-z0-9-]*|\*)$ ]]; then
        printf 'invalid min-tier in %s: %s\n' "$f" "$raw" >&2
        bad=1
        break
      fi
    done <<< "$pairs"
  done < <(skill_files)
  return $bad
}
eco_floor() {
  local floor="$1" args=(--tier "$floor" --root "$root")
  [ -z "$mode" ] || args+=(--mode "$mode")
  "$resolve" "${args[@]}"
}
if [ -z "$skill" ] && [ -z "$tier" ]; then
  validate
  exit $?
fi
{ [ -n "$skill" ] && [ -n "$tier" ]; } || { usage >&2; exit 2; }
[ "$(rank "$tier")" -gt 0 ] || { printf 'unknown tier: %s\n' "$tier" >&2; exit 2; }
file=""
while IFS= read -r f; do
  if [ "$(skill_name "$f")" = "$skill" ]; then file="$f"; break; fi
done < <(skill_files)
[ -n "$file" ] || { printf 'unknown skill: %s\n' "$skill" >&2; exit 2; }
raw="$(frontmatter_field "$file" min-tier)"
[ -n "$raw" ] || exit 0
floor=""
while read -r r t; do
  if [ "$r" = "*" ] || [ "$r" = "$role" ]; then floor="$t"; fi
done <<< "$(parse_floor "$raw")"
if [ -z "$floor" ]; then
  [ -z "$role" ] && { printf 'skill %s has per-role min-tier: pass --role\n' "$skill" >&2; exit 2; }
  printf 'unknown role for %s: %s\n' "$skill" "$role" >&2
  exit 2
fi
floor="$(eco_floor "$floor")" || exit 2
if [ "$(rank "$tier")" -lt "$(rank "$floor")" ]; then
  printf 'tier %s below min-tier %s for %s%s\n' "$tier" "$floor" "$skill" "${role:+ ($role)}" >&2
  exit 1
fi
