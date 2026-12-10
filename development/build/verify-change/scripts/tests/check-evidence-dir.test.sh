#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
new_tmp

tool="$here/../check-evidence-dir.sh"

good="$TMPROOT/good"
mkdir -p "$good/out"
printf '%s\n' '{"kinds":["script"],"reason":"parser change; no UI"}' > "$good/kinds.json"
cat > "$good/evidence.md" <<'EOF'
Date: 2026-11-28
PR: pending

## Proof

| Claim | Kind | Where |
| --- | --- | --- |
| aliases insert verify | script | out/pir-args.json |
EOF
printf '#!/usr/bin/env bash\necho ok\n' > "$good/verify.sh"

out="$("$tool" --allow-pending "$good")"; rc=$?
assert_rc "good pending rc" 0 $rc
assert_eq "good ok" true "$(jq -r .ok <<<"$out")"

out="$("$tool" "$good" 2>/dev/null)"; rc=$?
assert_rc "pending without flag fails" 1 $rc
assert_contains "pending message" "$(jq -r '.missing | join("|")' <<<"$out")" "PR URL"

printf 'https://example.test/pr/1\n' >> "$good/evidence.md"
out="$("$tool" "$good")"; rc=$?
assert_rc "url passes without flag" 0 $rc

none="$TMPROOT/none"
mkdir -p "$none"
printf '%s\n' '{"kinds":[],"reason":"docs only; no runtime behavior"}' > "$none/kinds.json"
cat > "$none/evidence.md" <<'EOF'
Date: 2026-11-28
PR: pending

## Proof

No behavior change.
EOF
out="$("$tool" --allow-pending "$none")"; rc=$?
assert_rc "empty kinds without script" 0 $rc
assert_eq "empty kinds ok" true "$(jq -r .ok <<<"$out")"

bad="$TMPROOT/bad"
mkdir -p "$bad"
cp "$good/evidence.md" "$bad/evidence.md"
printf '%s\n' '{"kinds":["nope"],"reason":"x"}' > "$bad/kinds.json"
printf 'x\n' > "$bad/shot.png"
printf 'x\n' > "$bad/verify.sh"
out="$("$tool" "$bad" 2>/dev/null)"; rc=$?
assert_rc "unknown kind and binary fail" 1 $rc
assert_contains "unknown kind" "$(jq -r '.missing | join("|")' <<<"$out")" "unknown kind nope"
assert_contains "binary" "$(jq -r '.missing | join("|")' <<<"$out")" "binary: shot.png"

noscript="$TMPROOT/noscript"
mkdir -p "$noscript"
printf '%s\n' '{"kinds":["script"],"reason":"needs a script"}' > "$noscript/kinds.json"
cp "$good/evidence.md" "$noscript/evidence.md"
out="$("$tool" "$noscript" 2>/dev/null)"; rc=$?
assert_rc "script kind without sh" 1 $rc
assert_contains "need sh" "$(jq -r '.missing | join("|")' <<<"$out")" "need a .sh"

big="$TMPROOT/big"
mkdir -p "$big"
cp "$good/kinds.json" "$good/evidence.md" "$good/verify.sh" "$big/"
dd if=/dev/zero of="$big/out.bin" bs=32769 count=1 status=none
out="$("$tool" "$big" 2>/dev/null)"; rc=$?
assert_rc "oversize fails" 1 $rc
assert_contains "oversize" "$(jq -r '.missing | join("|")' <<<"$out")" "over 32768B: out.bin"

ti="$TMPROOT/ti"
mkdir -p "$ti"
cp "$good/kinds.json" "$good/evidence.md" "$ti/"
skeleton() { sed 's/REPLACE: //g' "$here/../../assets/try-it.sh" > "$ti/try-it.sh"; }
cp "$here/../../assets/try-it.sh" "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "skeleton with REPLACE placeholder fails" 1 $rc
assert_contains "placeholder message" "$(jq -r '.missing | join("|")' <<<"$out")" "REPLACE: placeholder"
skeleton
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "skeleton try-it.sh passes" 0 $rc
for flag in --check --stop --no-open; do
  grep -v -e "^    $flag)" "$ti/try-it.sh" | sed "s/$flag/--gone/g" > "$ti/try-it.2"; mv "$ti/try-it.2" "$ti/try-it.sh"
  out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
  assert_rc "interactive script without $flag fails" 1 $rc
  assert_contains "interactive $flag" "$(jq -r '.missing | join("|")' <<<"$out")" "needs $flag"
  skeleton
done
for n in '--logs' 'tail -f' 'Look for' 'Must be absent'; do
  sed "s/$n/gone/g" "$ti/try-it.sh" > "$ti/try-it.2"; mv "$ti/try-it.2" "$ti/try-it.sh"
  out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
  assert_rc "log evidence without $n fails" 1 $rc
  assert_contains "log evidence $n" "$(jq -r '.missing | join("|")' <<<"$out")" "needs $n"
  skeleton
done
sed 's/^LOG_EVIDENCE=1/LOG_EVIDENCE=0/; s/--logs/--l/g; s/tail -f/t/g; s/Look for/x/g; s/Must be absent/y/g' "$ti/try-it.sh" > "$ti/try-it.2"; mv "$ti/try-it.2" "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "no log evidence needs no --logs" 0 $rc
skeleton
sed 's/MANUAL STEPS/steps/g' "$ti/try-it.sh" > "$ti/try-it.2"; mv "$ti/try-it.2" "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "interactive script without MANUAL STEPS fails" 1 $rc
assert_contains "interactive marker" "$(jq -r '.missing | join("|")' <<<"$out")" "MANUAL STEPS block"
skeleton
sed 's/^MANUAL=1/MANUAL=0/' "$ti/try-it.sh" | sed 's/--check/--c/g; s/--stop/--s/g; s/--no-open/--n/g; s/MANUAL STEPS/m/g' > "$ti/try-it.2"; mv "$ti/try-it.2" "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "self-cleaning try-it.sh needs no manual block" 0 $rc
skeleton
printf '#!/usr/bin/env bash\n[ "${1:-}" = --help ] && echo usage\necho PASS\n' > "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "try-it.sh without lifecycle fails" 1 $rc
for m in "must git clone" "trap ... EXIT" "readiness wait"; do
  assert_contains "try-it lifecycle: $m" "$(jq -r '.missing | join("|")' <<<"$out")" "$m"
done
printf 'echo PASS\n' > "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "bare try-it.sh fails" 1 $rc
assert_contains "try-it shebang" "$(jq -r '.missing | join("|")' <<<"$out")" "try-it.sh: needs a #!"
assert_contains "try-it help" "$(jq -r '.missing | join("|")' <<<"$out")" "try-it.sh: needs --help"

skeleton
printf '(cd "$dir" && mvn -q -pl system-tests verify -Dit.test=ItemsIT)\n' >> "$ti/try-it.sh"
out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
assert_rc "try-it.sh with scoped system tests passes" 0 $rc
for cmd in 'mvn test -Dtest=FooTest' 'pytest tests/system/test_items.py' 'go test -run TestItems ./...' './gradlew test --tests ItemsSystemTest'; do
  skeleton
  printf '(cd "$dir" && %s)\n' "$cmd" >> "$ti/try-it.sh"
  out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
  assert_rc "try-it.sh scoped $cmd passes" 0 $rc
done
for cmd in 'mvn -q clean verify' 'pytest -q' 'go test ./...' './gradlew test'; do
  skeleton
  printf '(cd "$dir" && %s)\n' "$cmd" >> "$ti/try-it.sh"
  out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
  assert_rc "try-it.sh unscoped $cmd fails" 1 $rc
  assert_contains "unscoped message: $cmd" "$(jq -r '.missing | join("|")' <<<"$out")" "unscoped test suite"
done
for cmd in 'pnpm test' 'npx vitest run' 'npm run test' 'npx jest'; do
  skeleton
  printf '(cd "$dir" && %s)\n' "$cmd" >> "$ti/try-it.sh"
  out="$("$tool" "$ti" 2>/dev/null)"; rc=$?
  assert_rc "try-it.sh unit runner $cmd fails" 1 $rc
  assert_contains "unit message: $cmd" "$(jq -r '.missing | join("|")' <<<"$out")" "unit test runner"
done

"$tool" >/dev/null 2>&1
assert_rc "no args" 2 $?
"$tool" "$TMPROOT/missing" >/dev/null 2>&1
assert_rc "missing dir" 2 $?

finish
