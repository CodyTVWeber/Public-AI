#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: check-pr-body.sh <body-file|-> [--repo DIR] [-h|--help]

Validates a pull request body against assets/pr-body.md:
  - headers: What changed, Where, Diagram (unless no behavior change), Risk, Review guide, Build, Proof, Try it
  - Risk starts with exactly one tier: low | medium | high, and has a "Merge policy: <profile>"
    line (conservative | balanced | yolo)
  - Review guide labels: Size, Start here, Look hard, Skim, Not in this change, Stack,
    Decisions to check
  - Build labels: Command, CI, Result
  - Proof table: Claim, Kind, Checked, Result
  - Try it: numbered step 1, at most 8 numbered steps; a change with script, curl, query, log, or build
    proof also needs one sh|bash|zsh paste block of at most 15 non-blank lines, no <id>-style
    placeholder: clone then bash a .sh in a dated plan folder; clone then the
    declared gate or a test command (npm/pnpm/yarn verify|test, npx vitest|jest, node --test);
    or inline checks of a live URL that print pass and fail (no localhost).
    A localhost URL with no clone-and-run bootstrap fails. No-behavior and screen-only bodies are exempt
  - --repo DIR reads .ai/verify.json gate for the declared-gate paste block
  - What changed: at most 8 non-blank lines
  - no leftover `<placeholder>` text or template sample text
Prints JSON: {"ok","tier","missing":[...],"warnings":[...]}
Exit: 0 ok, 1 failed (missing list in JSON), 2 usage
EOF
}

repo=""
src=""
while [ $# -gt 0 ]; do
  case "$1" in
    -h|--help) usage; exit 0 ;;
    --repo) [ $# -ge 2 ] || { usage >&2; exit 2; }; repo=$2; shift 2 ;;
    -) src="-"; shift ;;
    -*) usage >&2; exit 2 ;;
    *) [ -z "$src" ] || { usage >&2; exit 2; }; src=$1; shift ;;
  esac
done
[ -n "$src" ] || { usage >&2; exit 2; }
if [ -z "$repo" ]; then
  repo="$(git rev-parse --show-toplevel 2>/dev/null || true)"
fi
VERIFY_GATE=""
if [ -n "$repo" ] && [ -f "$repo/.ai/verify.json" ]; then
  VERIFY_GATE="$(jq -r '.gate // empty' "$repo/.ai/verify.json")"
fi
export VERIFY_GATE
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
has_header() { printf '%s\n' "$body" | grep -E "^## $1[[:space:]]*\$" >/dev/null; }

no_behavior() { printf '%s\n' "$body" | grep -Ei 'no behaviou?r change' >/dev/null; }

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
  printf '%s\n' "$diag" | grep -F '```mermaid' >/dev/null || missing+=("Diagram: mermaid fence required")
}

check_where() {
  has_header "Where" || return 0
  w="$(section Where)"
  printf '%s\n' "$w" | grep -E '\]\(|`[^`]*/' >/dev/null || missing+=("Where: link or path required")
}

check_proof_header() {
  has_header "Proof" || return 0
  hdr="$(section Proof | awk -F'|' '/^\|/{gsub(/^[[:space:]]+|[[:space:]]+$/,"",$0); print; exit}')"
  norm="$(printf '%s' "$hdr" | tr '[:upper:]' '[:lower:]' | tr -d ' `')"
  [ "$norm" = "|claim|kind|checked|result|" ] || missing+=("Proof: header must be Claim, Kind, Checked, Result")
  rows="$(section Proof | grep -Ec '^\|' || true)"
  [ "$rows" -ge "$PROOF_MIN_TABLE_LINES" ] || missing+=("Proof: at least one table row under the header")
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

check_proof_passing() {
  has_header "Proof" || return 0
  section Proof | awk '
    /^```/ { fence = !fence; next }
    fence && /(^|[^A-Za-z])FAIL([^A-Za-z]|$)/ && $0 !~ /(^|[^0-9])0 FAIL/ { bad = 1 }
    fence && tolower($0) ~ /(^|[^a-z])exit(ed)?( code| status)?[ :=]+[1-9]/ { bad = 1 }
    END { exit !bad }
  ' && missing+=("Proof: posted output shows a failing run (FAIL line, N FAIL, or non-zero exit); re-run until it passes, never post a failing run")
  return 0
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

RUNNING_APP='localhost|127\.0\.0\.1|0\.0\.0\.0'

try_needs_script() {
  section Proof | awk -F'|' 'NF>=4 && /^\|/ && !/---/ && !/claim.*kind/ {
    gsub(/^[[:space:]]+|[[:space:]]+$/,"",$3); print tolower($3)}' | grep -E '^(script|curl|query|log|build)$' >/dev/null
}

try_blocks() {
  awk '
    function is_gate() {
      if (gate_pat != "" && index($0, gate_pat)) return 1
      if ($0 ~ /(npm|pnpm|yarn)[[:space:]]+(run[[:space:]]+)?(verify|test)([^[:alnum:]_-]|$)/) return 1
      if ($0 ~ /npx[[:space:]]+(--yes[[:space:]]+)?(vitest|jest)/) return 1
      if ($0 ~ /node[[:space:]]+--test/) return 1
      return 0
    }
    function flush() { printf "%d %d %d %d %d %d\n", n, ph, (tolower(txt) ~ /pass/ && tolower(txt) ~ /fail/), clone, run, gate }
    BEGIN { gate_pat = ENVIRON["VERIFY_GATE"] }
    /^```/ {
      if (open) { if (sh) flush(); open = 0; sh = 0; next }
      open = 1; sh = ($0 ~ /^```(sh|bash|zsh|shell)[[:space:]]*$/); n = 0; ph = 0; txt = ""; clone = 0; run = 0; gate = 0; next
    }
    open && sh && /[^[:space:]]/ {
      n++; txt = txt "\n" $0
      if ($0 ~ /<[A-Za-z_][A-Za-z0-9_.-]*>|TODO|CHANGEME|REPLACE_ME|YOUR_[A-Z_]+|\{\{/) ph = 1
      if ($0 ~ /git clone/) clone = 1
      if ($0 ~ /(bash|sh|zsh)[ \t]+.*[0-9][0-9][0-9][0-9]-[0-9][0-9]-[0-9][0-9][_-][^ \t\/]*\/[^ \t\/]+\.sh/) run = 1
      if (is_gate()) gate = 1
    }
  '
}

check_try_script() {
  local blocks n ph pf clone run gate good=0 boot=0 bad=() line
  blocks="$(printf '%s\n' "$try" | try_blocks)"
  if [ -z "$blocks" ]; then
    missing+=("Try it: API/CLI proof needs one paste block: git clone the branch to a temp dir, then bash the plan-folder try-it.sh; git clone, then the declared gate or a test command; or inline checks of a live URL, at most $TRY_BLOCK_LINE_CAP lines, prints pass/fail; prose steps alone are not runnable")
    return 0
  fi
  while read -r n ph pf clone run gate; do
    line=()
    [ "$n" -le "$TRY_BLOCK_LINE_CAP" ] || line+=("Try it: shell block has $n lines (cap $TRY_BLOCK_LINE_CAP); move the checks into the plan-folder try-it.sh or the declared gate")
    [ "$ph" -eq 0 ] || line+=("Try it: shell block has a placeholder or TODO; use real values")
    if [ "$run" -eq 1 ]; then
      [ "$clone" -eq 1 ] || line+=("Try it: block runs a plan-folder .sh but does not git clone the branch first; bootstrap from nothing")
    elif [ "$gate" -eq 1 ]; then
      [ "$clone" -eq 1 ] || line+=("Try it: block runs a test command but does not git clone the branch first; bootstrap from nothing")
    else
      [ "$pf" -eq 1 ] || line+=("Try it: shell block must print pass and fail per check")
    fi
    if [ "${#line[@]}" -eq 0 ]; then good=1; boot=$((boot || run || gate)); else bad+=("${line[@]}"); fi
  done <<<"$blocks"
  [ "$good" -eq 1 ] || missing+=("${bad[@]}")
  if [ "$boot" -eq 0 ] && printf '%s\n' "$try" | grep -E "$RUNNING_APP" >/dev/null; then
    missing+=("Try it: assumes a running app (localhost URL) with no clone-and-run bootstrap; block must clone, then run try-it.sh or the declared gate")
  fi
}

check_try_it() {
  has_header "Try it" || return 0
  try="$(section "Try it")"
  printf '%s\n' "$try" | grep -E '^[[:space:]]*1\.[[:space:]]+[^[:space:]]' >/dev/null || missing+=("Try it: numbered step 1.")
  steps="$(printf '%s\n' "$try" | grep -Ec '^[[:space:]]*[0-9]+\.' || true)"
  if [ "$steps" -gt "$TRY_STEP_CAP" ]; then
    missing+=("Try it: at most $TRY_STEP_CAP steps (got $steps)")
  fi
  no_behavior && return 0
  has_header "Proof" && try_needs_script || return 0
  check_try_script
}

check_what_changed() {
  has_header "What changed" || return 0
  wc="$(section "What changed" | grep -c '[^[:space:]]' || true)"
  if [ "$wc" -gt "$WHAT_CHANGED_LINE_CAP" ]; then
    missing+=("What changed: $wc non-blank lines (limit $WHAT_CHANGED_LINE_CAP)")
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
  section Risk | grep -Ei 'Merge policy:[[:space:]]*`?(conservative|balanced|yolo)`?([^[:alnum:]]|$)' >/dev/null || \
    missing+=("Risk: 'Merge policy: <conservative|balanced|yolo>' line")
}

check_review_guide() {
  has_header "Review guide" || return 0
  guide="$(section "Review guide")"
  for label in "Size" "Start here" "Look hard" "Skim" "Not in this change" "Stack" "Decisions to check"; do
    printf '%s\n' "$guide" | grep -F "**$label:**" >/dev/null || missing+=("Review guide label: **$label:**")
  done
}

check_build() {
  has_header "Build" || return 0
  build="$(section Build)"
  for label in "Command" "CI" "Result"; do
    printf '%s\n' "$build" | grep -E "^[[:space:]]*[-*][[:space:]]+$label:[[:space:]]*[^[:space:]]" >/dev/null || missing+=("Build label: $label:")
  done
}

check_rollback() {
  [ "${tier:-}" = high ] || return 0
  has_header "Rollback" || missing+=("header: ## Rollback (required for high tier)")
  has_header "Rollback" || return 0
  rb="$(section Rollback)"
  printf '%s\n' "$rb" | grep '[^[:space:]]' >/dev/null || missing+=("Rollback: empty")
  if printf '%s\n' "$rb" | grep -F 'this section is required' >/dev/null; then
    missing+=("Rollback: still the template text")
  fi
}

check_placeholders() {
  stripped="$(printf '%s\n' "$body" | awk '/^```/ { fence = !fence; next } !fence { print }')"
  while IFS= read -r ph; do
    [ -n "$ph" ] && missing+=("leftover placeholder: $ph")
  done < <(printf '%s\n' "$stripped" | { grep -Eo '`<[^`>]+>`' || true; } | sort -u)
  if printf '%s\n' "$body" | grep -F 'replace with the real call' >/dev/null; then
    missing+=("leftover template sample: 'replace with the real call'")
  fi
  if printf '%s\n' "$body" | grep -F 'Caller --> Changed' >/dev/null; then
    missing+=("leftover template sample: example diagram")
  fi
  if printf '%s\n' "$body" | grep -F 'Api->>Db: example read' >/dev/null; then
    missing+=("leftover template sample: example mermaid diagram")
  fi
}

PROOF_MIN_TABLE_LINES=3
TRY_BLOCK_LINE_CAP=15
TRY_STEP_CAP=8
WHAT_CHANGED_LINE_CAP=8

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
check_proof_passing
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