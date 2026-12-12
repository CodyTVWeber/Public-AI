#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../repo/test-lib.sh"
skip_unless_cli capture-before-after nc || { report_skip; exit 0; }
new_tmp

tool="$here/../verify-change_capture-before-after.sh"
r="$TMPROOT/repo"
new_repo "$r"
g() { git -C "$r" "$@"; }
printf '<h1>OLD headline</h1>\n' >"$r/page.html"
g add -A; g commit -qm base
g branch -M main; g checkout -q -b feature
printf '<h1>NEW headline</h1>\n' >"$r/page.html"
g commit -qam feature

printf 'mkdir -p dist && cp page.html dist/index.html\n' >"$TMPROOT/build.sh"
cat >"$TMPROOT/cap.sh" <<'CAP'
node -e 'fetch(process.argv[1]).then(r => r.text()).then(t => {
  const head = Buffer.from("89504e470d0a1a0a0000000d49484452000000640000006400000000", "hex");
  require("node:fs").writeFileSync(process.argv[2], Buffer.concat([head, Buffer.from(t + "x".repeat(4000))]));
})' "$1" "$2"
CAP
build="bash $TMPROOT/build.sh"
start='python3 -I -m http.server {port} --directory dist'
cap="bash $TMPROOT/cap.sh {url} {out}"
run_tool() { (cd "$r" && "$tool" "$@" 2>>"$TMPROOT/err"); }

out="$("$tool" --help)"; rc=$?
assert_rc "help rc" 0 $rc
assert_contains "help names copy-only" "$out" "--copy-only"
assert_contains "help names capture-cmd" "$out" "--capture-cmd"

"$tool" >/dev/null 2>&1; assert_rc "no flags" 2 $?
"$tool" --topic t --build b --start 'x {port}' >/dev/null 2>&1; assert_rc "missing base-ref" 2 $?
"$tool" --topic t --build b --start x --base-ref main >/dev/null 2>&1; assert_rc "start without port placeholder" 2 $?
"$tool" --topic t --start 'x {port}' --base-ref main >/dev/null 2>&1; assert_rc "missing build" 2 $?
"$tool" --topic t --build b --start 'x {port}' --base-ref main --grep x >/dev/null 2>&1; assert_rc "grep without copy-only" 2 $?
"$tool" --bogus >/dev/null 2>&1; assert_rc "unknown flag" 2 $?
(cd "$TMPROOT" && "$tool" --topic t --build b --start 'x {port}' --base-ref main --capture-cmd c >/dev/null 2>&1); assert_rc "outside a repo" 3 $?
run_tool --topic t --build "$build" --start "$start" --base-ref nope --capture-cmd "$cap" --out "$TMPROOT/o0" >/dev/null; assert_rc "bad base ref" 3 $?

res="$(run_tool --topic t --build "$build" --start "$start" --base-ref main --capture-cmd "$cap" --out "$TMPROOT/o1" --port-start 4310)"; rc=$?
assert_rc "pair rc" 0 $rc
assert_eq "pair before path" "$TMPROOT/o1/before/before.png" "$(jq -r .before <<<"$res")"
assert_eq "pair after path" "$TMPROOT/o1/after/after.png" "$(jq -r .after <<<"$res")"
assert_contains "before shows base page" "$(cat "$TMPROOT/o1/before/before.png")" "OLD headline"
assert_contains "after shows feature page" "$(cat "$TMPROOT/o1/after/after.png")" "NEW headline"
assert_eq "check is a json object" "object" "$(jq -r '.check | type' <<<"$res")"
assert_eq "two distinct ports" "true" "$(jq '.ports.before != .ports.after and .ports.before != null' <<<"$res")"
assert_eq "feature tree untouched by base build" "clean" "$(g status --porcelain | grep -v '^?? dist' | grep -q . && echo dirty || echo clean)"
for p in $(jq -r '.ports | .[]' <<<"$res"); do nc -z localhost "$p" 2>/dev/null && bad "server on $p orphaned" || ok; done

python3 -I -m http.server 4330 --directory "$TMPROOT" >/dev/null 2>&1 &
holder=$!
"$here/../wait-until.sh" --port 4330 --timeout 10 >/dev/null
res="$(run_tool --topic t --build "$build" --start "$start" --base-ref main --capture-cmd "$cap" --out "$TMPROOT/o2" --port-start 4330)"; rc=$?
assert_rc "port taken: still ok" 0 $rc
assert_eq "port taken: holder skipped" "true" "$(jq '[.ports.before, .ports.after] | all(. != 4330)' <<<"$res")"
assert_eq "port taken: holder still listening" "0" "$(nc -z localhost 4330 >/dev/null 2>&1; echo $?)"
kill "$holder"; wait "$holder" 2>/dev/null

res="$(run_tool --topic t --build "$build" --start "$start" --copy-only --grep "NEW headline" --capture-cmd "$cap" --out "$TMPROOT/o3" --port-start 4350)"; rc=$?
assert_rc "copy-only match rc" 0 $rc
assert_eq "copy-only match present" "true" "$(jq .bundle_match.present <<<"$res")"
assert_eq "copy-only has no before" "null" "$(jq .before <<<"$res")"
assert_eq "copy-only checks the after shot" "object" "$(jq -r '.check | type' <<<"$res")"
assert_eq "copy-only no before dir" "no" "$([ -e "$TMPROOT/o3/before" ] && echo yes || echo no)"

res="$(run_tool --topic t --build "$build" --start "$start" --copy-only --grep "OLD headline" --capture-cmd "$cap" --out "$TMPROOT/o4" --port-start 4370)"; rc=$?
assert_rc "copy-only no match rc" 0 $rc
assert_eq "copy-only no match present" "false" "$(jq .bundle_match.present <<<"$res")"

run_tool --topic t --build 'exit 7' --start "$start" --copy-only --capture-cmd "$cap" --out "$TMPROOT/o5" >/dev/null; assert_rc "build failure" 1 $?
run_tool --topic t --build "$build" --start "$start" --copy-only --capture-cmd 'false' --out "$TMPROOT/o6" --port-start 4390 >/dev/null; assert_rc "capture failure" 1 $?

[ "$FAIL" -eq 0 ] || cat "$TMPROOT/err" >&2
finish
