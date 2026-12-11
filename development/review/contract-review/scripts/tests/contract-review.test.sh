#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

ledger="$here/../contract-review_doc-ledger.sh"
xref="$here/../contract-review_xref-check.sh"
lens="$here/../contract-review_run-lens.sh"
early="$here/../contract-review_early-exit.sh"
ok_pack="$TMPROOT/ok"
fail_pack="$TMPROOT/fail"
cond_pack="$TMPROOT/cond"

write_ok() {
  mkdir -p "$ok_pack"
  cat >"$ok_pack/set.json" <<'EOF'
{"expected":["agreement.md","cover-note.md","exhibit-a.md"],"conditional":[],"terms":["Deliverable","Services","Work Product"]}
EOF
  cat >"$ok_pack/cover-note.md" <<'EOF'
Listed:
- agreement.md
- exhibit-a.md
EOF
  cat >"$ok_pack/agreement.md" <<'EOF'
# 1. Scope
Scope. Deliverable items sit in Exhibit A.
"Services" means the work in Scope.
"Deliverable" means an item listed in Exhibit A.
"Work Product" means Deliverables.

# 2. Fees
The pack is a fixed fee. Monthly platform fee sits in this body only.

# 3. Order of precedence
Order of precedence: agreement, then Exhibit A. The agreement prevails over a cover note.

# 4. Schedule
Milestone dates follow business days. Business days exclude public holidays and announced closures.

# 5. Acceptance
Acceptance of a Deliverable is written. Deemed accepted after 10 business days of silence.

# 6. IP
Work Product is assigned to Buyer. Confidential information stays in the packet. Security controls sit in Exhibit A.

# 7. AI tool
AI tool use is listed in Exhibit A. Packet data stays out of vendor training.

# 8. Liability
Limitation of liability caps each party's liability. Vendor warrants Work Product. Vendor indemnifies for IP claims. Warranty period begins on Acceptance.

# 9. Termination
Either party may terminate for material breach. The final fee is the unpaid fixed fee for accepted Deliverables.

See Exhibit A. See Section 2.
EOF
  cat >"$ok_pack/exhibit-a.md" <<'EOF'
# Exhibit A
Deliverable list. Security controls. AI tool list.
EOF
}

write_fail() {
  mkdir -p "$fail_pack"
  cat >"$fail_pack/set.json" <<'EOF'
{"expected":["agreement.md","cover-note.md","exhibit-a.md","exhibit-z.md"],"conditional":[],"terms":["Deliverable","GhostTerm","Services"]}
EOF
  cat >"$fail_pack/cover-note.md" <<'EOF'
Listed:
- agreement.md
- exhibit-a.md
- exhibit-z.md
EOF
  cat >"$fail_pack/agreement.md" <<'EOF'
# 1. Scope
Scope. Deliverable items sit in Exhibit A, to be determined.
"Services" means the work in Scope.
"Deliverable" means an item listed in Exhibit A.

# 2. Fees
The pack is a fixed fee. Monthly platform fee sits here. Extra work is also billed.

# 3. Order of precedence
Order of precedence: agreement. An email shall prevail over the agreement.

# 4. Schedule
Milestone dates follow calendar days.

# 5. Acceptance
Acceptance requires both parties' written agreement with no time limit.

# 6. IP
Work Product is assigned to Buyer. Confidential information stays in the packet. Security controls sit in Exhibit A.

# 7. AI tool
AI tool use is listed in Exhibit A. Vendor may use all inputs to train models.

# 8. Liability
Limitation of liability caps each party's liability. Vendor warrants Work Product. Vendor indemnifies for IP claims. Warranty period begins on the Effective Date.

# 9. Termination
Either party may terminate for material breach. The final fee is the unpaid fixed fee.

See Exhibit Z. See Section 99.9.
EOF
  cat >"$fail_pack/exhibit-a.md" <<'EOF'
# Exhibit A
Deliverable list. Monthly platform fee is restated here.
EOF
  printf 'orphan\n' >"$fail_pack/orphan.md"
}

write_cond() {
  mkdir -p "$cond_pack"
  cat >"$cond_pack/set.json" <<'EOF'
{"expected":["agreement.md","cover-note.md"],"conditional":["exhibit-b.md"],"terms":[]}
EOF
  cat >"$cond_pack/cover-note.md" <<'EOF'
Listed:
- agreement.md
- exhibit-b.md (if any)
EOF
  printf '# 1. Scope\nScope.\n' >"$cond_pack/agreement.md"
}

write_ok
write_fail
write_cond

out="$("$ledger" "$ok_pack")"; rc=$?
assert_rc "ledger ok pack" 0 "$rc"
assert_eq "ledger ok flag" true "$(jq -r .ok <<<"$out")"
assert_eq "ledger ok missing" '[]' "$(jq -c .missing <<<"$out")"
assert_eq "ledger ok extra" '[]' "$(jq -c .extra <<<"$out")"
assert_eq "ledger ok terms missing" '[]' "$(jq -c '.terms.missing' <<<"$out")"

out="$("$ledger" "$fail_pack")"; rc=$?
assert_rc "ledger fail pack" 1 "$rc"
assert_eq "ledger fail missing exhibit" true "$(jq -e '.missing | index("exhibit-z.md") != null' <<<"$out")"
assert_eq "ledger fail extra orphan" true "$(jq -e '.extra | index("orphan.md") != null' <<<"$out")"
assert_eq "ledger fail ghost term" true "$(jq -e '.terms.missing | index("GhostTerm") != null' <<<"$out")"

out="$("$ledger" "$cond_pack")"; rc=$?
assert_rc "ledger conditional absent" 0 "$rc"
assert_eq "ledger unattached conditional" true "$(jq -e '.unattached | index("exhibit-b.md") != null' <<<"$out")"

out="$("$xref" "$ok_pack")"; rc=$?
assert_rc "xref ok pack" 0 "$rc"
assert_eq "xref ok dangling" '[]' "$(jq -c .dangling <<<"$out")"

out="$("$xref" "$fail_pack")"; rc=$?
assert_rc "xref fail pack" 1 "$rc"
assert_eq "xref dangling exhibit" true "$(jq -e '.dangling | index("exhibit z") != null' <<<"$out")"
assert_eq "xref dangling section" true "$(jq -e '.dangling | index("section 99.9") != null' <<<"$out")"

out="$("$lens" --all "$ok_pack")"; rc=$?
assert_rc "lenses ok pack" 0 "$rc"
assert_eq "lenses ok flag" true "$(jq -r .ok <<<"$out")"
assert_eq "lenses ok fail count" 0 "$(jq -r .fail <<<"$out")"

out="$("$lens" 2 "$fail_pack")"; rc=$?
assert_rc "lens double-charge fail" 1 "$rc"
assert_eq "also-billed fails" false "$(jq -r '.checks[] | select(.id=="also-billed") | .ok' <<<"$out")"
assert_eq "multi-file fee fails" false "$(jq -r '.checks[] | select(.id=="fee-phrase-once") | .ok' <<<"$out")"

out="$("$lens" 8 "$fail_pack")"; rc=$?
assert_rc "lens ai fail" 1 "$rc"
assert_eq "train-models fails" false "$(jq -r '.checks[] | select(.id=="train-models") | .ok' <<<"$out")"

printf '{"rounds":[{"clean":true},{"clean":true}]}\n' >"$TMPROOT/two-clean.json"
out="$("$early" "$TMPROOT/two-clean.json")"; rc=$?
assert_rc "early-exit two clean" 0 "$rc"
assert_eq "early-exit stop" true "$(jq -r .stop <<<"$out")"

printf '{"rounds":[{"clean":true},{"clean":false}]}\n' >"$TMPROOT/mixed.json"
out="$("$early" "$TMPROOT/mixed.json")"; rc=$?
assert_rc "early-exit mixed" 1 "$rc"
assert_eq "early-exit continue" false "$(jq -r .stop <<<"$out")"

printf '[true,true]\n' >"$TMPROOT/bool-array.json"
out="$("$early" "$TMPROOT/bool-array.json")"; rc=$?
assert_rc "early-exit bool array" 0 "$rc"

"$ledger" --help >/dev/null; assert_rc "ledger help" 0 $?
"$ledger" >/dev/null 2>&1; assert_rc "ledger no args" 2 $?
"$ledger" "$TMPROOT/missing" >/dev/null 2>&1; assert_rc "ledger missing dir" 3 $?
"$xref" >/dev/null 2>&1; assert_rc "xref no args" 2 $?
"$lens" >/dev/null 2>&1; assert_rc "lens no args" 2 $?
"$lens" 99 "$ok_pack" >/dev/null 2>&1; assert_rc "lens unknown" 2 $?
"$early" >/dev/null 2>&1; assert_rc "early no args" 2 $?
"$early" "$TMPROOT/no-file.json" >/dev/null 2>&1; assert_rc "early missing file" 3 $?

finish
