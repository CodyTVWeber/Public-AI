#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: check-pr-body.sh <body-file|-> [-h|--help]

Validates a pull request body against assets/pr-body.md:
  - headers: What changed, Where, Diagram (unless no behavior change), Risk, Review guide, Build, Proof, Try it
  - Risk starts with exactly one tier: low | medium | high, and has a "Merge policy: <profile>"
    line (conservative | balanced | yolo)
  - Review guide labels: Size, Start here, Look hard, Skim, Not in this change, Stack,
    Decisions to check
  - Build labels: Command, CI, Result
  - Proof table: Claim, Kind, Checked, Result
  - Try it: numbered step 1, at most 8 numbered steps
  - What changed: at most 8 non-blank lines
  - no leftover `<placeholder>` text or template sample text
Prints JSON: {"ok","tier","missing":[...],"warnings":[...]}
Exit: 0 ok, 1 failed (missing list in JSON), 2 usage
EOF
}

case "${1:-}" in
  -h|--help) usage; exit 0 ;;
  "") usage >&2; exit 2 ;;
esac
src="$1"
if [ "$src" = "-" ]; then
  body="$(cat)"
elif [ -f "$src" ]; then
  body="$(cat "$src")"
else
  echo "check-pr-body: no such file: $src" >&2
  exit 2
fi

missing=()
warnings=()

section() {
  printf '%s\n' "$body" | awk -v h="## $1" '
    /^```/ { fence = !fence }
    !fence && $0 == h { on = 1; next }
    !fence && /^## / { on = 0 }
    on { print }
  '
}
has_header() { printf '%s\n' "$body" | grep -Eq "^## $1[[:space:]]*\$"; }

no_behavior() { printf '%s\n' "$body" | grep -Eiq 'no behaviou?r change'; }

check_required_headers() {
  for h in "What changed" "Where" "Risk" "Review guide" "Build" "Proof" "Try it"; do
    has_header "$h" || missing+=("header: ## $h")
  done
}

check_diagram() {
  no_behavior && return 0
  has_header "Diagram" || missing+=("header: ## Diagram")
  has_header "Diagram" || return 0
  diag="$(section Diagram)"
  printf '%s\n' "$diag" | grep -Fq '```mermaid' || missing+=("Diagram: mermaid fence required")
}

check_where() {
  has_header "Where" || return 0
  w="$(section Where)"
  printf '%s\n' "$w" | grep -Eq '\]\(|`[^`]*/' || missing+=("Where: link or path required")
}

check_proof_header() {
  has_header "Proof" || return 0
  hdr="$(section Proof | awk -F'|' '/^\|/{gsub(/^[[:space:]]+|[[:space:]]+$/,"",$0); print; exit}')"
  norm="$(printf '%s' "$hdr" | tr '[:upper:]' '[:lower:]' | tr -d ' `')"
  [ "$norm" = "|claim|kind|checked|result|" ] || missing+=("Proof: header must be Claim, Kind, Checked, Result")
  rows="$(section Proof | grep -Ec '^\|' || true)"
  [ "$rows" -ge 3 ] || missing+=("Proof: at least one table row under the header")
}

check_proof_fences() {
  has_header "Proof" || return 0
  p="$(section Proof)"
  kinds="$(printf '%s\n' "$p" | awk -F'|' 'NF>=4 && /^\|/ && !/---/ && !/claim.*kind/ {
    gsub(/^[[:space:]]+|[[:space:]]+$/,"",$3); print tolower($3)}')"
  while IFS= read -r k; do
    [ -n "$k" ] || continue
    proof_needs_fence "$k" || continue
    printf '%s\n' "$p" | proof_has_stdout || missing+=("Proof: stdout fence required for kind $k")
  done <<<"$kinds"
}

proof_needs_fence() {
  local kind="$1"
  case "$kind" in script|curl|query|log) return 0 ;; *) return 1 ;; esac
}

proof_has_stdout() {
  awk '
    /^```/ {
      if (open) { open = 0; next }
      open = 1
      if ($0 !~ /^```mermaid/) found = 1
    }
    END { exit !found }
  '
}

check_try_it() {
  has_header "Try it" || return 0
  try="$(section "Try it")"
  printf '%s\n' "$try" | grep -Eq '^[[:space:]]*1\.[[:space:]]+[^[:space:]]' || missing+=("Try it: numbered step 1.")
  steps="$(printf '%s\n' "$try" | grep -Ec '^[[:space:]]*[0-9]+\.' || true)"
  if [ "$steps" -gt 8 ]; then
    missing+=("Try it: at most 8 steps (got $steps)")
  fi
}

check_what_changed() {
  has_header "What changed" || return 0
  wc="$(section "What changed" | grep -c '[^[:space:]]' || true)"
  if [ "$wc" -gt 8 ]; then
    missing+=("What changed: $wc non-blank lines (limit 8)")
  fi
}

check_risk() {
  has_header "Risk" || return 0
  first="$(section Risk | sed -n '/[^[:space:]]/{p;q;}')"
  if [[ "$first" == *low*medium*high* ]]; then
    missing+=("risk tier: pick one of low, medium, high")
  elif [[ "$first" =~ ^[[:space:]]*[\`*]*(low|medium|high)([^[:alnum:]]|$) ]]; then
    tier="${BASH_REMATCH[1]}"
  else
    missing+=("risk tier: Risk must start with low, medium or high")
  fi
  section Risk | grep -Eiq 'Merge policy:[[:space:]]*`?(conservative|balanced|yolo)`?([^[:alnum:]]|$)' || \
    missing+=("Risk: 'Merge policy: <conservative|balanced|yolo>' line")
}

check_review_guide() {
  has_header "Review guide" || return 0
  guide="$(section "Review guide")"
  for label in "Size" "Start here" "Look hard" "Skim" "Not in this change" "Stack" "Decisions to check"; do
    printf '%s\n' "$guide" | grep -Fq "**$label:**" || missing+=("Review guide label: **$label:**")
  done
}

check_build() {
  has_header "Build" || return 0
  build="$(section Build)"
  for label in "Command" "CI" "Result"; do
    printf '%s\n' "$build" | grep -Eq "^[[:space:]]*[-*][[:space:]]+$label:[[:space:]]*[^[:space:]]" || missing+=("Build label: $label:")
  done
}

check_rollback() {
  [ "${tier:-}" = high ] || return 0
  has_header "Rollback" || missing+=("header: ## Rollback (required for high tier)")
  has_header "Rollback" || return 0
  rb="$(section Rollback)"
  printf '%s\n' "$rb" | grep -q '[^[:space:]]' || missing+=("Rollback: empty")
  if printf '%s\n' "$rb" | grep -Fq 'this section is required'; then
    missing+=("Rollback: still the template text")
  fi
}

check_placeholders() {
  stripped="$(printf '%s\n' "$body" | awk '/^```/ { fence = !fence; next } !fence { print }')"
  while IFS= read -r ph; do
    [ -n "$ph" ] && missing+=("leftover placeholder: $ph")
  done < <(printf '%s\n' "$stripped" | { grep -Eo '`<[^`>]+>`' || true; } | sort -u)
  if printf '%s\n' "$body" | grep -Fq 'replace with the real call'; then
    missing+=("leftover template sample: 'replace with the real call'")
  fi
  if printf '%s\n' "$body" | grep -Fq 'Caller --> Changed'; then
    missing+=("leftover template sample: example diagram")
  fi
  if printf '%s\n' "$body" | grep -Fq 'Api->>Db: example read'; then
    missing+=("leftover template sample: example mermaid diagram")
  fi
}

tier=""
check_required_headers
check_diagram
check_where
check_what_changed
check_risk
check_review_guide
check_build
check_proof_header
check_proof_fences
check_try_it
check_rollback
check_placeholders

ok=true
[ "${#missing[@]}" -eq 0 ] || ok=false
to_json() { if [ "$#" -eq 0 ]; then echo '[]'; else printf '%s\n' "$@" | jq -Rn '[inputs]'; fi; }
jq -nc --argjson ok "$ok" --arg tier "$tier" \
  --argjson missing "$(to_json "${missing[@]+"${missing[@]}"}")" \
  --argjson warnings "$(to_json "${warnings[@]+"${warnings[@]}"}")" \
  '{ok:$ok,tier:$tier,missing:$missing,warnings:$warnings}'
[ "$ok" = true ] || exit 1
exit 0