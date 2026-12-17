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

mk '{"flows":[{"id":"fan","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"},{"id":"c","kind":"service","label":"C"},{"id":"f","kind":"actor","label":"F"},{"id":"e","kind":"service","label":"E"},{"id":"g","kind":"db","label":"G"},{"id":"h","kind":"db","label":"H"},{"id":"i","kind":"saas","label":"I"}],"edges":[{"from":"a","to":"b","label":"x"},{"from":"a","to":"c","label":"x"},{"from":"b","to":"e","label":"x"},{"from":"c","to":"e","label":"x"},{"from":"f","to":"e","label":"x"},{"from":"e","to":"g","label":"x"},{"from":"e","to":"h","label":"x"},{"from":"h","to":"i","label":"x"}]}]}' fan
msg="$(run fan)"; assert_rc "8 nodes in 5 columns with branches" 0 $?
case "$(cat "$TMPROOT/o-fan/fan.svg")" in *NaN*) bad "NaN in branching layout" ;; *) ok ;; esac

mk '{"flows":[{"id":"tall","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"},{"id":"c","kind":"service","label":"C"},{"id":"d","kind":"service","label":"D"},{"id":"e","kind":"service","label":"E"}],"edges":[{"from":"a","to":"b","label":"x"},{"from":"a","to":"c","label":"x"},{"from":"a","to":"d","label":"x"},{"from":"a","to":"e","label":"x"}]}]}' tall
msg="$(run tall)"; assert_rc "4 nodes in one column render" 0 $?
case "$(cat "$TMPROOT/o-tall/tall.svg")" in *NaN*) bad "NaN in tall column" ;; *) ok ;; esac
mk '{"flows":[{"id":"wide","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"},{"id":"c","kind":"service","label":"C"},{"id":"d","kind":"service","label":"D"},{"id":"e","kind":"service","label":"E"},{"id":"f","kind":"service","label":"F"},{"id":"g","kind":"service","label":"G"},{"id":"h","kind":"service","label":"H"},{"id":"i","kind":"service","label":"I"},{"id":"j","kind":"service","label":"J"},{"id":"k","kind":"service","label":"K"},{"id":"l","kind":"service","label":"L"},{"id":"m","kind":"service","label":"M"}],"edges":[{"from":"a","to":"b","label":"x"},{"from":"a","to":"c","label":"x"},{"from":"a","to":"d","label":"x"},{"from":"a","to":"e","label":"x"},{"from":"a","to":"f","label":"x"},{"from":"a","to":"g","label":"x"},{"from":"a","to":"h","label":"x"},{"from":"a","to":"i","label":"x"},{"from":"a","to":"j","label":"x"},{"from":"a","to":"k","label":"x"},{"from":"a","to":"l","label":"x"},{"from":"a","to":"m","label":"x"}]}]}' wide
msg="$(run wide)"; assert_rc "13 nodes rejected by total cap" 1 $?
assert_contains "total cap named" "$msg" "13 nodes, max 12"

mk '{"flows":[{"id":"dup","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"}],"edges":[{"from":"a","to":"b","label":"first"},{"from":"a","to":"b","label":"second"}]}]}' dup
msg="$(run dup)"; assert_rc "same-direction duplicate edges render" 0 $?
assert_eq "duplicate edges plus legend arrow" 3 "$(grep -c "<line x1=\"[0-9.]*\" y1=\"[0-9.]*\" x2=\"[0-9.]*\" y2=\"[0-9.]*\" stroke=\"#000000\" stroke-width=\"1.2\" marker" "$TMPROOT/o-dup/dup.svg")"
assert_eq "duplicate edges offset apart" 3 "$(grep -o 'y1="[0-9.]*"' "$TMPROOT/o-dup/dup.svg" | sort -u | grep -c y1)"

mk '{"flows":[{"id":"long","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"}],"edges":[{"from":"a","to":"b","label":"submit the territory request form"}]}]}' long
msg="$(run long)"; assert_rc "33-char edge label accepted" 0 $?
assert_contains "label wraps first line" "$(cat "$TMPROOT/o-long/long.svg")" "submit the territory"
assert_contains "label wraps second line" "$(cat "$TMPROOT/o-long/long.svg")" ">request form</tspan>"
mk '{"flows":[{"id":"huge","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"}],"edges":[{"from":"a","to":"b","label":"0123456789012345678901234567890123456789012345678"}]}]}' huge
msg="$(run huge)"; assert_rc "49-char edge label rejected" 1 $?

mk '{"flows":[{"id":"txt","title":"T","description":"Why <this> flow","notes":["Footnote one","Footnote & two"],"nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"}],"edges":[{"from":"a","to":"b","label":"go","note":"Edge note here","manual":true}]}]}' txt
msg="$(run txt)"; assert_rc "description notes and edge note render" 0 $?
page="$(cat "$TMPROOT/o-txt/index.html")"
assert_contains "description in index" "$page" "Why &lt;this&gt; flow"
assert_contains "footnote in index" "$page" "Footnote &amp; two"
assert_contains "edge note in index" "$page" "Edge note here"
assert_contains "numbered step list" "$page" '<ol class="steps">'
assert_contains "manual tag in step list" "$page" ">MANUAL<"
assert_not_contains "notes stay out of svg" "$(cat "$TMPROOT/o-txt/txt.svg")" "Edge note here"
assert_not_contains "no toc for one flow" "$page" "<nav>"
assert_contains "toc for many flows" "$html" "<nav>"

mk '{"flows":[{"id":"badtxt","description":5,"notes":"x","nodes":[{"id":"a","kind":"service","label":"A"},{"id":"b","kind":"service","label":"B"}],"edges":[{"from":"a","to":"b","label":"go","note":7}]}]}' badtxt
msg="$(run badtxt)"; assert_rc "wrong text types rejected" 1 $?
assert_contains "description type named" "$msg" "description must be a string"
assert_contains "notes type named" "$msg" "notes must be an array of strings"
assert_contains "edge note type named" "$msg" "note must be a string"

mk '{"flows":[{"id":"lnk","nodes":[{"id":"a","kind":"service","label":"A","ref":"system/a"},{"id":"b","kind":"db","label":"B","ref":"system/b","href":"https://example.test/b?x=1&y=2"}],"edges":[{"from":"a","to":"b","label":"go","ref":"edge/lnk/1"}]}]}' lnk
msg="$(run lnk)"; assert_rc "ref and href render" 0 $?
lnk="$(cat "$TMPROOT/o-lnk/lnk.svg")"
assert_contains "node ref" "$lnk" '<g data-ref="system/a">'
assert_contains "edge ref" "$lnk" '<g data-ref="edge/lnk/1">'
assert_contains "edge hit line" "$lnk" 'pointer-events="stroke"'
assert_contains "href link" "$lnk" '<a href="https://example.test/b?x=1&amp;y=2"><g data-ref="system/b">'
assert_eq "one group per node and edge" 3 "$(grep -c "<g data-ref=" "$TMPROOT/o-lnk/lnk.svg")"
mk '{"flows":[{"id":"badref","nodes":[{"id":"a","kind":"service","label":"A","ref":5},{"id":"b","kind":"db","label":"B"}],"edges":[{"from":"a","to":"b","label":"go","href":7}]}]}' badref
msg="$(run badref)"; assert_rc "non-string ref rejected" 1 $?
assert_contains "ref type named" "$msg" "node 1 ref must be a string"
assert_contains "href type named" "$msg" "edge 1 href must be a string"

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
