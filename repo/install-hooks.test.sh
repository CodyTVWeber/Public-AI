#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp
unset PRIVACY_REQUIRE_PATTERNS

repo="$TMPROOT/repo"
new_repo "$repo"
mkdir -p "$repo/repo"
cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo/repo/"
: > "$repo/.privacyallow"
ticket="AB""C-12"

blocks=""
HOOK_BUDGET_PRECOMMIT_MS=3000
now_ms() { node -p 'Date.now()'; }
IDLE_REF_MS=240
calibrate_pct() {
  local t0 t1 i cal pct
  t0="$(now_ms)"; for i in $(seq 20); do git -C "$1" rev-parse HEAD >/dev/null 2>&1; done; t1="$(now_ms)"
  cal=$((t1 - t0)); pct=$((cal * 100 / IDLE_REF_MS))
  [ "$pct" -lt 100 ] && pct=100
  echo "$pct"
}
scaled_budget() { echo $(($1 * $2 / 100)); }
bg() {
  local n="$1"
  ( export XDG_CONFIG_HOME="$TMPROOT/xdg-$n"; "block_$n"; printf "%d %d\n" "$PASS" "$FAIL" > "$TMPROOT/res.$n" ) 2> "$TMPROOT/err.$n" &
  blocks="$blocks $n"
}

block_main() {
  out="$(cd "$repo" && repo/install-hooks.sh 2>&1)"; assert_rc "install ok" 0 $?
  for h in pre-commit commit-msg; do
    [ -x "$repo/.git/hooks/$h" ] && ok || bad "$h installed and executable"
  done
  assert_contains "commit-msg wired" "$(cat "$repo/.git/hooks/commit-msg")" 'check-privacy.sh" --message "$1"'

  out="$(cd "$repo" && repo/install-hooks.sh 2>&1)"; assert_rc "reinstall ok" 0 $?
  [ ! -e "$repo/.git/hooks/pre-commit.bak" ] && ok || bad "own hook not backed up on reinstall"

  printf 'plain note\n' > "$repo/ok.txt"
  git -C "$repo" add -- ok.txt
  out="$(git -C "$repo" commit -m 'docs: add note' 2>&1)"; assert_rc "clean commit passes" 0 $?

  printf 'see %s\n' "$ticket" > "$repo/bad.txt"
  git -C "$repo" add -- bad.txt
  out="$(git -C "$repo" commit -m 'docs: second note' 2>&1)"; rc=$?
  assert_rc "pre-commit blocks bad content" 1 $rc
  assert_contains "block names rule" "$out" "ticket id"
  git -C "$repo" reset -q -- bad.txt; rm -f "$repo/bad.txt"

  printf 'more\n' >> "$repo/ok.txt"
  git -C "$repo" add -- ok.txt
  out="$(git -C "$repo" commit -m "docs: mention $ticket" 2>&1)"; rc=$?
  assert_rc "commit-msg blocks bad message" 1 $rc
  assert_contains "message block reports location" "$out" "message:1"
}

block_repo2() {
  repo2="$TMPROOT/repo2"
  new_repo "$repo2"
  mkdir -p "$repo2/repo" "$repo2/.git/hooks"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo2/repo/"
  printf '#!/bin/sh\necho foreign-ran >&2\n' > "$repo2/.git/hooks/pre-commit"
  chmod +x "$repo2/.git/hooks/pre-commit"
  out="$(cd "$repo2" && repo/install-hooks.sh 2>&1)"; assert_rc "install over foreign hook" 0 $?
  assert_contains "backup announced" "$out" "pre-commit.bak"
  assert_contains "backup kept foreign content" "$(cat "$repo2/.git/hooks/pre-commit.bak")" "foreign-ran"
  printf 'x\n' > "$repo2/f.txt"
  git -C "$repo2" add -- f.txt
  out="$(git -C "$repo2" commit -m 'docs: x' 2>&1)"; assert_contains "foreign hook still runs" "$out" "foreign-ran"

  printf '#!/bin/sh\necho other\n' > "$repo2/.git/hooks/commit-msg"
  printf '#!/bin/sh\necho older\n' > "$repo2/.git/hooks/commit-msg.bak"
  out="$(cd "$repo2" && repo/install-hooks.sh 2>&1)"; assert_rc "refuses to clobber when .bak taken" 3 $?
  assert_contains "foreign commit-msg untouched" "$(cat "$repo2/.git/hooks/commit-msg")" "other"
}

block_repo10() {
  repo10="$TMPROOT/repo10"
  new_repo "$repo10"
  mkdir -p "$repo10/repo" "$repo10/shared/g"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo10/repo/"
  cp "$here/../shared/check-links.sh" "$here/../shared/check-links.mjs" "$here/../shared/git-root.mjs" "$repo10/shared/"
  chmod +x "$repo10/shared/check-links.sh"
  : > "$repo10/.privacyallow"
  (cd "$repo10" && repo/install-hooks.sh >/dev/null 2>&1)
  printf '[gone](missing.md)\n' > "$repo10/shared/g/a.md"
  git -C "$repo10" add -- shared/g/a.md
  out="$(git -C "$repo10" commit -m 'docs: link' 2>&1)"; assert_rc "pre-commit blocks a broken link" 1 $?
  assert_contains "names the broken link" "$out" "shared/g/a.md -> missing.md"
  printf '# ok\n' > "$repo10/shared/g/missing.md"
  git -C "$repo10" add -- shared/g/missing.md
  git -C "$repo10" commit -q -m 'docs: link' >/dev/null 2>&1; assert_rc "pre-commit passes once the link resolves" 0 $?
}

block_repo3() {
  repo3="$TMPROOT/repo3"
  new_repo "$repo3"
  mkdir -p "$repo3/repo" "$repo3/scripts/clean-code"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo3/repo/"
  : > "$repo3/.privacyallow"
  printf '#!/usr/bin/env bash\necho clean-code-ran >&2\nexit 1\n' > "$repo3/scripts/clean-code/check-clean-code.sh"
  printf '#!/usr/bin/env bash\nexit 1\n' > "$repo3/scripts/clean-code/check-mr-size.sh"
  chmod +x "$repo3/scripts/clean-code/"*.sh
  out="$(cd "$repo3" && repo/install-hooks.sh 2>&1)"; assert_rc "install with clean-code present" 0 $?
  [ -x "$repo3/.git/hooks/pre-push" ] && ok || bad "pre-push installed and executable"
  assert_contains "pre-push wires check-root" "$(cat "$repo3/.git/hooks/pre-push")" "check-root.sh"
  printf 'y\n' > "$repo3/g.txt"
  git -C "$repo3" add -- g.txt
  out="$(git -C "$repo3" commit -m 'docs: y' 2>&1)"; rc=$?
  assert_rc "pre-commit chains clean-code and blocks" 1 $rc
  assert_contains "clean-code hook ran" "$out" "clean-code-ran"
  (cd "$repo3" && .git/hooks/pre-push origin url >/dev/null 2>&1); assert_rc "pre-push blocks on size exit 1" 1 $?
  printf '#!/usr/bin/env bash\nexit 2\n' > "$repo3/scripts/clean-code/check-mr-size.sh"
  (cd "$repo3" && .git/hooks/pre-push origin url >/dev/null 2>&1); assert_rc "pre-push allows size exit 2" 0 $?
}

block_repo4() {
  repo4="$TMPROOT/repo4"
  new_repo "$repo4"
  mkdir -p "$repo4/repo"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo4/repo/"
  printf '#!/usr/bin/env bash\nexec "$(git rev-parse --show-toplevel)/scripts/check-privacy.sh"\n' > "$repo4/.git/hooks/pre-commit"
  chmod +x "$repo4/.git/hooks/pre-commit"
  out="$(cd "$repo4" && repo/install-hooks.sh 2>&1)"; assert_rc "legacy privacy hook replaced" 0 $?
  [ ! -e "$repo4/.git/hooks/pre-commit.bak" ] && ok || bad "legacy hook not backed up"
  assert_contains "legacy hook upgraded" "$(cat "$repo4/.git/hooks/pre-commit")" "managed-by"
}

block_repo5() {
  repo5="$TMPROOT/repo5"
  new_repo "$repo5"
  mkdir -p "$repo5/repo" "$repo5/scripts" "$repo5/repo/setup-repo/assets/scripts"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo5/repo/"
  : > "$repo5/.privacyallow"
  printf '#!/usr/bin/env bash\necho canonical-ran >&2\nexit 1\n' > "$repo5/repo/setup-repo/assets/scripts/check-clean-code.sh"
  chmod +x "$repo5/repo/setup-repo/assets/scripts/check-clean-code.sh"
  out="$(cd "$repo5" && repo/install-hooks.sh 2>&1)"; assert_rc "install with canonical clean-code only" 0 $?
  printf 'z\n' > "$repo5/h.txt"
  git -C "$repo5" add -- h.txt
  out="$(git -C "$repo5" commit -m 'docs: z' 2>&1)"; rc=$?
  assert_rc "pre-commit falls back to the canonical clean-code script" 1 $rc
  assert_contains "canonical script ran" "$out" "canonical-ran"
  mkdir -p "$repo5/scripts/clean-code"
  printf '#!/usr/bin/env bash\necho installed-ran >&2\nexit 0\n' > "$repo5/scripts/clean-code/check-clean-code.sh"
  chmod +x "$repo5/scripts/clean-code/check-clean-code.sh"
  out="$(git -C "$repo5" commit -m 'docs: z' 2>&1)"; rc=$?
  assert_rc "installed copy wins over the canonical script" 0 $rc
  assert_contains "installed copy ran" "$out" "installed-ran"
  assert_not_contains "canonical script skipped" "$out" "canonical-ran"
}

block_repo6() {
  repo6="$TMPROOT/repo6"
  new_repo "$repo6"
  mkdir -p "$repo6/repo"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo6/repo/"
  : > "$repo6/.privacyallow"
  (cd "$repo6" && repo/install-hooks.sh >/dev/null 2>&1)
  assert_not_contains "no require env without a patterns file" "$(cat "$repo6/.git/hooks/pre-commit")" "PRIVACY_REQUIRE_PATTERNS"
  printf 'see %s\n' "$ticket" > "$repo6/bad.txt"
  git -C "$repo6" add -- bad.txt
  git -C "$repo6" commit -q --no-verify -m 'docs: bad'
  out="$(cd "$repo6" && .git/hooks/pre-push origin url 2>&1)"; rc=$?
  assert_rc "pre-push blocks a pushed ticket id" 1 $rc
  assert_contains "pre-push reports the line" "$out" "bad.txt:1"
  printf 'fine\n' > "$repo6/ok.txt"
  git -C "$repo6" add -- ok.txt
  git -C "$repo6" commit -q --no-verify -m 'docs: ok'
  out="$(cd "$repo6" && .git/hooks/pre-push origin url 2>&1)"; assert_rc "pre-push without upstream scans the last commit only" 0 $?
}

block_repo7() {
  repo7="$TMPROOT/repo7"
  new_repo "$repo7"
  mkdir -p "$repo7/repo" "$repo7/repo/setup-repo/assets/scripts" "$repo7/repo/setup-repo/assets/scripts"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo7/repo/"
  printf '#!/usr/bin/env bash\nexit 1\n' > "$repo7/repo/setup-repo/assets/scripts/check-mr-size.sh"
  chmod +x "$repo7/repo/setup-repo/assets/scripts/check-mr-size.sh"
  (cd "$repo7" && repo/install-hooks.sh >/dev/null 2>&1)
  (cd "$repo7" && .git/hooks/pre-push origin url >/dev/null 2>&1); assert_rc "pre-push falls back to the canonical size check" 1 $?
}

block_repo8() {
  repo8="$TMPROOT/repo8"
  new_repo "$repo8"
  mkdir -p "$repo8/repo" "$repo8/.git/info"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo8/repo/"
  : > "$repo8/.privacyallow"
  printf 'zorb''co[a-z]*\n' > "$repo8/.git/info/privacy-patterns"
  (cd "$repo8" && repo/install-hooks.sh >/dev/null 2>&1)
  for h in pre-commit commit-msg pre-push; do
    assert_contains "$h requires the patterns file" "$(cat "$repo8/.git/hooks/$h")" "export PRIVACY_REQUIRE_PATTERNS=1"
  done
  printf 'fine\n' > "$repo8/ok.txt"
  git -C "$repo8" add -- ok.txt
  out="$(git -C "$repo8" commit -m 'docs: ok' 2>&1)"; assert_rc "commit passes with the patterns file" 0 $?
  rm -f "$repo8/.git/info/privacy-patterns"
  printf 'more\n' >> "$repo8/ok.txt"
  git -C "$repo8" add -- ok.txt
  out="$(git -C "$repo8" commit -m 'docs: more' 2>&1)"; rc=$?
  assert_rc "commit blocks once the patterns file is gone" 1 $rc
  assert_contains "block names the file" "$out" "privacy-patterns"
}

block_repo8u() {
  repo8u="$TMPROOT/repo8u"
  new_repo "$repo8u"
  mkdir -p "$repo8u/repo" "$XDG_CONFIG_HOME/public-ai"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo8u/repo/"
  : > "$repo8u/.privacyallow"
  user_file="$XDG_CONFIG_HOME/public-ai/privacy-patterns"
  printf 'zorb''co[a-z]*\n' > "$user_file"
  (cd "$repo8u" && repo/install-hooks.sh >/dev/null 2>&1)
  for h in pre-commit commit-msg pre-push; do
    assert_contains "$h requires patterns when the user-level file exists" "$(cat "$repo8u/.git/hooks/$h")" "export PRIVACY_REQUIRE_PATTERNS=1"
  done
  printf 'fine\n' > "$repo8u/ok.txt"
  git -C "$repo8u" add -- ok.txt
  out="$(git -C "$repo8u" commit -m 'docs: ok' 2>&1)"; assert_rc "commit passes with the user-level file" 0 $?
  rm -f "$user_file"
  printf 'more\n' >> "$repo8u/ok.txt"
  git -C "$repo8u" add -- ok.txt
  out="$(git -C "$repo8u" commit -m 'docs: more' 2>&1)"; rc=$?
  assert_rc "commit blocks once the user-level file is gone" 1 $rc
  assert_contains "block names the user-level file" "$out" "$user_file"
}

block_repo9() {
  repo9="$TMPROOT/repo9"
  new_repo "$repo9"
  mkdir -p "$repo9/repo"
  cp "$here/check-privacy.sh" "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$here/install-hooks.sh" "$repo9/repo/"
  git -C "$repo9" config core.hooksPath custom-hooks
  out="$(cd "$repo9" && repo/install-hooks.sh 2>&1)"; assert_rc "install with core.hooksPath" 0 $?
  assert_contains "core.hooksPath warned" "$out" "core.hooksPath"
  [ -x "$repo9/custom-hooks/pre-commit" ] && ok || bad "hooks written to core.hooksPath"
}

block_latency() {
  local root clone t0 t1 ms name budget cmd pct
  root="$(cd "$here/.." && pwd)"
  clone="$TMPROOT/real"
  git clone -q --local "$root" "$clone" 2>/dev/null || { bad "clone for latency check"; return; }
  git -C "$clone" config user.name tester
  git -C "$clone" config user.email tester.example
  mkdir -p "$clone/.git/info"
  printf 'zzzunmatchablezzz\n' > "$clone/.git/info/privacy-patterns"
  (cd "$clone" && repo/install-hooks.sh >/dev/null 2>&1)
  printf 'tiny\n' > "$clone/latency.txt"
  git -C "$clone" add -- latency.txt
  pct="$(calibrate_pct "$clone")"
  echo "latency load factor: ${pct}% (idle ref ${IDLE_REF_MS}ms per 20 rev-parse)"
  HOOK_BUDGET_PRECOMMIT_MS="$(scaled_budget 3000 "$pct")"
  t0="$(now_ms)"; (cd "$clone" && .git/hooks/pre-commit >/dev/null 2>&1); t1="$(now_ms)"
  ms=$((t1 - t0))
  [ "$ms" -le "$HOOK_BUDGET_PRECOMMIT_MS" ] && ok || bad "pre-commit on a tiny change took ${ms}ms, budget ${HOOK_BUDGET_PRECOMMIT_MS}ms"
  payload='{"tool_name":"Bash","tool_input":{"command":"ls"},"cwd":"'"$clone"'"}'
  while IFS='|' read -r name budget cmd; do
    t0="$(now_ms)"; (cd "$clone" && CLAUDE_PROJECT_DIR="$clone" printf '%s' "$payload" | "$clone/$cmd" >/dev/null 2>&1); t1="$(now_ms)"
    ms=$((t1 - t0)); budget="$(scaled_budget "$budget" "$pct")"
    [ "$ms" -le "$budget" ] && ok || bad "agent hook $name took ${ms}ms, budget ${budget}ms"
  done <<EOF2
git-approval-guard|1500|repo/guard/adapters/claude/git-approval-guard.sh
check-root|1500|repo/guard/adapters/claude/check-root.sh
push-mr-guard|2000|repo/setup-repo/assets/scripts/adapters/claude/push-mr-guard.sh
post-git-check|2000|repo/setup-repo/assets/scripts/adapters/claude/post-git-check.sh
lint-docs|1500|shared/lint/adapters/claude/lint-docs.sh
lint-explainer|1500|understand/explain-code/adapters/claude/lint-explainer.sh
EOF2
  printf '#!/bin/sh\nsleep 3\n' > "$clone/slow-hook.sh"; chmod +x "$clone/slow-hook.sh"
  t0="$(now_ms)"; "$clone/slow-hook.sh"; t1="$(now_ms)"
  ms=$((t1 - t0))
  [ "$ms" -gt "$(scaled_budget 1500 100)" ] && ok || bad "2x-slow hook not detected against idle budget"
}

bg main
bg repo2
bg repo10
bg repo3
bg repo4
bg repo5
bg repo6
bg repo7
bg repo8
bg repo8u
bg repo9
wait
for n in $blocks; do
  cat "$TMPROOT/err.$n" >&2
  if [ -f "$TMPROOT/res.$n" ]; then read -r p f < "$TMPROOT/res.$n"; PASS=$((PASS + p)); FAIL=$((FAIL + f)); else bad "block $n aborted"; fi
done

block_latency
(cd "$repo" && .git/hooks/pre-push origin url >/dev/null 2>&1); assert_rc "pre-push without clean-code is a no-op" 0 $?
out="$(cd "$repo" && repo/install-hooks.sh 2>&1)"
assert_not_contains "no warning without core.hooksPath" "$out" "core.hooksPath"
out="$(cd "$repo" && repo/install-hooks.sh --bogus 2>&1)"; assert_rc "bad flag" 2 $?
finish
