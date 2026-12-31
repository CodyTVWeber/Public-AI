OPEN_Q="Open questions"
SPEC_HEADINGS=("Goal" "Users" "Scope" "Non-goals" "Acceptance criteria" "Verification" "Constraints" "Design sources" "Decisions" "$OPEN_Q")
GLOSSARY_HEADINGS=("Terms")
ALIGNMENT_HEADINGS=("Task" "Agreed" "Assumptions" "$OPEN_Q" "Status")
TASK_MAX_LINES=5
ABSENT="required file is absent"
DESIGN_AUTH='^(exact|partial|reference)$'

soft() { "$@" || return 0; }

section() { md_prose "$1" | awk -v h="## $2" '$0==h{f=1;next} /^## /{f=0} f&&NF{print NR "\t" $0}'; }

table_rows() { soft grep -E '^\|' "$1" | soft grep -vE '^\|[ -]*---|^\| *(Term|Source) '; }

check_headings() {
  local file="$1" h
  shift
  for h in "$@"; do
    md_prose "$DIR/$file" | grep -qxF "## $h" || v missing-heading "$file" 0 "## $h"
  done
}

check_acceptance() {
  local n text expect=1 num
  while IFS=$'\t' read -r n text; do
    if [[ "$text" =~ ^-\ AC-([0-9]+):\ .+ ]]; then
      num="${BASH_REMATCH[1]}"
      (( num == expect )) || v ac-number spec.md "$n" "expected AC-$expect, found AC-$num"
      expect=$((num + 1))
    else
      v ac-number spec.md "$n" "not in the form '- AC-N: text'"
    fi
  done < <(section "$DIR/spec.md" "Acceptance criteria")
  (( expect > 1 )) || v ac-number spec.md 0 "no acceptance criteria"
}

merge_tool() {
  local tool="$1" file="$2" force="" raw rule detail
  [[ "$file" == bug.md ]] && force=bug-writeup
  [[ -f "$tool" && -f "$DIR/$file" ]] || return 0
  raw="$(bash "$tool" "$DIR/$file" 2>/dev/null || true)"
  while IFS=$'\t' read -r rule detail; do
    [[ -n "$rule" ]] || continue
    v "${force:-$rule}" "$file" 0 "$detail"
  done < <(jq -r '.violations[]? | [.rule, .detail] | @tsv' <<<"$raw")
}

check_questions() {
  local file="$1" n text
  while IFS=$'\t' read -r n text; do
    [[ "$text" =~ ^-\ \((blocking|non-blocking)\)\  ]] || v question-unmarked "$file" "$n" "mark as (blocking) or (non-blocking)"
  done < <(section "$DIR/$file" "$OPEN_Q")
}

check_design() {
  local row authority
  while IFS= read -r row; do
    authority="$(md_cell 3 <<<"$row")"
    [[ "$authority" == *"{{"* || "$authority" =~ $DESIGN_AUTH ]] ||
      v design-authority spec.md 0 "authority '$authority' is not exact, partial or reference"
  done < <(section "$DIR/spec.md" "Design sources" | cut -f2- | soft grep -E '^\|' | soft grep -vE '^\|[ -]*---|^\| *Source ')
}

aligned_value() {
  [[ -f "$DIR/alignment.md" ]] || { echo ""; return 0; }
  soft grep -E '^Aligned: (yes|no)$' "$DIR/alignment.md" | head -n 1 | cut -d' ' -f2
}

blocking_count() {
  local total=0 f c
  for f in spec.md alignment.md; do
    c="$(section "$DIR/$f" "$OPEN_Q" | soft grep -c $'^[0-9]*\t- (blocking)')"
    total=$((total + c))
  done
  echo "$total"
}

check_outcome() {
  local outcome
  outcome="$(md_line "$1" Outcome)"
  [[ -z "$outcome" || "$outcome" == none || "$outcome" == *bet.md* ]] ||
    v outcome-line alignment.md 0 "Outcome: links the discover bet.md or is none; never a copy"
}

check_alignment() {
  local file="$DIR/alignment.md" aligned who lines
  lines="$(section "$file" Task | wc -l | tr -d ' ')"
  (( lines <= TASK_MAX_LINES )) || v task-too-long alignment.md 0 "$lines lines"
  aligned="$(aligned_value)"
  who="$(md_line "$file" "Confirmed by")"
  [[ -n "$aligned" && "$(grep -c '^Aligned:' "$file")" -eq 1 ]] || v aligned-line alignment.md 0 "need one 'Aligned: yes|no' line"
  grep -q '^Confirmed by:' "$file" || v aligned-line alignment.md 0 "need a 'Confirmed by:' line"
  check_outcome "$file"
  [[ "$aligned" == yes ]] || return 0
  (( $(blocking_count) == 0 )) || v blocking-open alignment.md 0 "Aligned: yes with a blocking question open"
  [[ -n "$who" && "$who" != none && "$who" != *"{{"* ]] || v blocking-open alignment.md 0 "Aligned: yes without a name in Confirmed by"
}

check_terms() {
  local terms ref n
  terms="$(table_rows "$DIR/glossary.md" | while IFS= read -r row; do md_cell 2 <<<"$row"; done | tr '[:upper:]' '[:lower:]')"
  md_prose "$DIR/spec.md" | soft grep -noE '\[\[[^]]+\]\]' | while IFS=: read -r n ref; do
    ref="$(tr '[:upper:]' '[:lower:]' <<<"${ref#\[\[}")"
    ref="${ref%\]\]}"
    grep -qxF -- "$ref" <<<"$terms" || v unknown-term spec.md "$n" "[[${ref}]] is not in glossary.md"
  done
}

check_spec_body() {
  check_headings spec.md "${SPEC_HEADINGS[@]}"
  check_acceptance
  merge_tool "$here/../../../build/verify-change/scripts/check-pyramid.sh" spec.md
  check_questions spec.md
  check_design
}

check_alignment_body() {
  check_headings alignment.md "${ALIGNMENT_HEADINGS[@]}"
  check_questions alignment.md
  check_alignment
  [[ -f "$DIR/bug.md" ]] || return 0
  merge_tool "$here/../../../intake/scripts/check-bug-writeup.sh" bug.md
}
