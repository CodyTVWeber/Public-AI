#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../repo/test-lib.sh"
new_tmp

lint="$here/lint-explainer.sh"

good="$TMPROOT/good.html"
cat > "$good" <<'EOF'
<html><body>
<div id="before-list"></div><div id="after-list"></div>
<script>
const ITEMS = []; const FAIL_INDEX = 1;
function runAnimation() { document.getElementById('before-list').innerHTML = ''; document.getElementById("after-list"); }
</script>
</body></html>
EOF
out="$("$lint" "$good" 2>&1)"; assert_rc "good explainer passes" 0 $?

sed 's/<html>/<html>{{TITLE}}/' "$good" > "$TMPROOT/ph.html"
out="$("$lint" "$TMPROOT/ph.html" 2>&1)"; rc=$?
assert_rc "placeholder fails" 1 $rc
assert_contains "placeholder named" "$out" "{{TITLE}}"

sed 's/id="after-list"/id="after-lst"/' "$good" > "$TMPROOT/id.html"
out="$("$lint" "$TMPROOT/id.html" 2>&1)"; rc=$?
assert_rc "missing id fails" 1 $rc
assert_contains "missing id named" "$out" "after-list"

sed 's|</script>||' "$good" > "$TMPROOT/sc.html"
out="$("$lint" "$TMPROOT/sc.html" 2>&1)"; rc=$?
assert_rc "unbalanced script fails" 1 $rc
assert_contains "script reported" "$out" "unbalanced script tags"

printf '<html>{{NOT_AN_EXPLAINER}}</html>\n' > "$TMPROOT/other.html"
out="$("$lint" "$TMPROOT/other.html" 2>&1)"; assert_rc "non-explainer html ignored" 0 $?

hook() { printf '{"tool_name":"Write","tool_input":{"file_path":"%s"}}' "$1" | "$here/adapters/claude/lint-explainer.sh" 2>&1; }
out="$(hook "$TMPROOT/id.html")"; rc=$?
assert_rc "hook exits 2 on failure" 2 $rc
assert_contains "hook feedback on stderr text" "$out" "after-list"
out="$(hook "$good")"; assert_rc "hook ok on good file" 0 $?
out="$(hook "$TMPROOT/notes.txt")"; assert_rc "hook ignores non-html" 0 $?
out="$(hook "$TMPROOT/missing.html")"; assert_rc "hook ignores missing file" 0 $?
mkdir -p "$TMPROOT/templates"
cp "$TMPROOT/ph.html" "$TMPROOT/templates/t.html"
out="$(hook "$TMPROOT/templates/t.html")"; assert_rc "hook skips templates dir" 0 $?
out="$("$lint" 2>&1)"; assert_rc "usage" 2 $?
finish
