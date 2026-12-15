#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../repo/test-lib.sh"
new_tmp

gen="$here/../flow-diagram.mjs"
spec="$here/../../examples/order-flows.json"
out="$TMPROOT/out"

msg="$(node "$gen" "$spec" --out "$out" 2>&1)"; assert_rc "example spec renders" 0 $?
assert_contains "reports count" "$msg" "2 flows"
for f in place-order.svg ship-order.svg index.html; do
  [ -s "$out/$f" ] && ok || bad "missing output $f"
done

svg="$(cat "$out/ship-order.svg")"
assert_contains "svg root" "$svg" "<svg xmlns"
assert_contains "service circle" "$svg" "<circle"
assert_contains "database path" "$svg" "<ellipse"
assert_contains "saas rounded rect" "$svg" 'rx="14"'
assert_contains "manual dashed orange" "$svg" 'stroke-dasharray="6 4"'
assert_contains "gap tag" "$svg" ">GAP<"
assert_contains "legend" "$svg" "Automated step"
assert_contains "step number and verb" "$svg" "return tracking"
assert_contains "white background" "$svg" 'fill="#ffffff"'
assert_not_contains "no script" "$svg" "<script"
assert_not_contains "no external ref" "$svg" "href="

html="$(cat "$out/index.html")"
assert_contains "html embeds both flows" "$html" "Place an order"
assert_contains "html embeds second flow" "$html" "Ship an order"
assert_not_contains "html has no CDN" "$html" "https://"
assert_not_contains "html has no script" "$html" "<script"

assert_eq "gap tag only in legend when no gap" 1 "$(grep -o ">GAP<" "$out/place-order.svg" | wc -l | tr -d " ")"
assert_eq "gap tag on edge plus legend" 2 "$(grep -o ">GAP<" "$out/ship-order.svg" | wc -l | tr -d " ")"

mk() { printf '%s\n' "$1" > "$TMPROOT/$2.json"; }
run() { node "$gen" "$TMPROOT/$1.json" --out "$TMPROOT/o-$1" 2>&1; }

mk '{"flows":[{"id":"big","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"},{"id":"c","kind":"service","label":"C"},{"id":"d","kind":"service","label":"D"},{"id":"e","kind":"service","label":"E"},{"id":"f","kind":"service","label":"F"},{"id":"g","kind":"service","label":"G"},{"id":"h","kind":"service","label":"H"}],"edges":[{"from":"a","to":"b","label":"x"},{"from":"b","to":"c","label":"x"},{"from":"c","to":"d","label":"x"},{"from":"d","to":"e","label":"x"},{"from":"e","to":"f","label":"x"},{"from":"f","to":"g","label":"x"},{"from":"g","to":"h","label":"x"}]}]}' big
msg="$(run big)"; assert_rc "8 nodes rejected" 1 $?
assert_contains "split advice" "$msg" "split into more flows"
msg="$(node "$gen" "$TMPROOT/big.json" --out "$TMPROOT/o-big2" --max-nodes 8 2>&1)"; assert_rc "max-nodes raises cap" 0 $?

mk '{"flows":[{"id":"bad","nodes":[{"id":"a","kind":"robot","label":"A"},{"id":"b","kind":"db","label":"B"},{"id":"c","kind":"db","label":"C"}],"edges":[{"from":"a","to":"zzz","label":"x"}]}]}' bad
msg="$(run bad)"; assert_rc "bad spec rejected" 1 $?
assert_contains "kind named" "$msg" "kind must be one of"
assert_contains "unknown node named" "$msg" "unknown node zzz"
assert_contains "orphan named" "$msg" "node c has no edge"

mk '{"flows":[]}' empty
msg="$(run empty)"; assert_rc "empty flows rejected" 1 $?

mk '{"flows":[{"id":"esc","nodes":[{"id":"a","kind":"actor","label":"A & <B>"},{"id":"b","kind":"service","label":"Svc"}],"edges":[{"from":"a","to":"b","label":"say \"hi\""}]}]}' esc
msg="$(run esc)"; assert_rc "escape spec renders" 0 $?
esc="$(cat "$TMPROOT/o-esc/esc.svg")"
assert_contains "ampersand escaped" "$esc" "A &amp; &lt;B&gt;"
assert_contains "quote escaped" "$esc" "say &quot;hi&quot;"

mk '{"flows":[{"id":"loop","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"},{"id":"c","kind":"service","label":"C"}],"edges":[{"from":"a","to":"b","label":"one"},{"from":"b","to":"c","label":"two"},{"from":"c","to":"a","label":"back"}]}]}' loop
msg="$(run loop)"; assert_rc "back edge renders" 0 $?
case "$(cat "$TMPROOT/o-loop/loop.svg")" in *NaN*) bad "NaN in layout" ;; *) ok ;; esac

printf 'not json' > "$TMPROOT/junk.json"
msg="$(run junk)"; assert_rc "unreadable spec" 2 $?

msg="$(node "$gen" 2>&1)"; assert_rc "no args is usage" 2 $?
assert_contains "usage text" "$msg" "usage: flow-diagram.mjs"
msg="$(node "$gen" --help 2>&1)"; assert_rc "help ok" 0 $?
finish
