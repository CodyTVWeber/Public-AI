#!/usr/bin/env bash
set -euo pipefail

usage() {
  cat <<'EOF'
Usage: morning-brief_suggested-time.sh
Grep SKILL.md for suggested_time and the enum. Write a fixture PDF and assert sample-brief.txt lines.
Exit: 0 pass, 1 fail, 2 usage.
EOF
}

case "${1:-}" in -h|--help) usage; exit 0 ;; esac
[[ $# -eq 0 ]] || { usage >&2; exit 2; }

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../../../.." && pwd)"
PACK="$ROOT/life/morning-brief"
SAMPLE="$PACK/fixtures/sample-brief.txt"
fails=0

skill() {
  local f="$PACK/SKILL.md"
  grep -q suggested_time "$f" && grep -q midday "$f" && grep -q anytime "$f" \
    && grep -Eq 'morning|afternoon|evening' "$f" || { fail "SKILL.md missing suggested_time or an enum value"; return; }
  pass "SKILL.md names suggested_time and the enum"
}

sample_pdf() {
  local dir out
  dir="$(mktemp -d)"
  out="$dir/brief.pdf"
  if node "$PACK/brief.mjs" --source fixture --no-print --out "$out" --date 2026-12-06 \
    && sample_lines_in "$out"; then
    pass "fixture PDF matches sample-brief.txt"
  else
    fail "brief.mjs fixture PDF or sample line"
  fi
  rm -rf "$dir"
}

styled_pdf() {
  local py dir out
  py="${MORNING_BRIEF_PYTHON:-python3}"
  if ! "$py" -c "from reportlab.pdfgen import canvas" >/dev/null 2>&1; then
    pass "styled PDF skipped (reportlab missing)"
    return
  fi
  dir="$(mktemp -d)"
  out="$dir/styled.pdf"
  if node "$PACK/brief.mjs" --model "$PACK/fixtures/styled-model.json" --no-print --out "$out" \
    && command -v pdftotext >/dev/null \
    && styled_labels "$(pdftotext -layout "$out" -)"; then
    pass "styled PDF contains suggested-time labels"
  else
    fail "styled PDF missing suggested-time labels"
  fi
  rm -rf "$dir"
}

sample_lines_in() {
  local line escaped
  while IFS= read -r line || [[ -n "$line" ]]; do
    [[ -z "$line" ]] && continue
    escaped="$(printf '%s' "$line" | sed 's/\\/\\\\/g; s/(/\\(/g; s/)/\\)/g')"
    grep -Fq -- "$escaped" "$1" || return 1
  done < "$SAMPLE"
}

styled_labels() {
  printf '%s' "$1" | grep -Fq morning && printf '%s' "$1" | grep -Fq midday \
    && printf '%s' "$1" | grep -Fq afternoon && printf '%s' "$1" | grep -Fq evening \
    && printf '%s' "$1" | grep -Fq anytime
}

fail() { echo "FAIL $1"; fails=$((fails + 1)); }
pass() { echo "PASS $1"; }

skill
sample_pdf
styled_pdf
[[ "$fails" -eq 0 ]] && echo "ALL PASS" || echo "$fails FAIL"
[[ "$fails" -eq 0 ]]
