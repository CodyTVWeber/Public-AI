#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../../../../scripts/tests/lib.sh"
new_tmp

wip="$here/../board-wip.sh"
read_board="$here/../board-read.sh"
stubs="$TMPROOT/bin"
f="$TMPROOT/board.json"

board() {
  jq -n --argjson limit "$1" '{tracker: "gitlab", columns: [
    {name: "Ready", limit: null, cards: [{key: "#7", title: "Saved carts"}, {key: "#9", title: "Retry pay"}]},
    {name: "In progress", limit: $limit, cards: [{key: "#3", title: "Timeouts"}]},
    {name: "Done", limit: null, cards: []}]}' > "$f"
}

field() { "$wip" "$f" "${@:2}" 2>/dev/null | jq -r "$1"; }

write_stubs() {
  mkdir -p "$stubs"
  cat > "$stubs/glab" <<'STUB'
#!/usr/bin/env bash
case "$2" in
  *boards) printf '[{"id": 4, "lists": [{"label": {"name": "In progress"}, "position": 1, "max_issue_count": 2}, {"label": {"name": "Ready"}, "position": 0, "max_issue_count": 0}]}]' ;;
  *labels=Ready) printf '[{"iid": 7, "title": "Saved carts"}]' ;;
  *labels=In%20progress) printf '[{"iid": 3, "title": "Timeouts"}, {"iid": 5, "title": "Copy fix"}]' ;;
esac
STUB
  cat > "$stubs/gh" <<'STUB'
#!/usr/bin/env bash
printf '{"items": [{"status": "Ready", "content": {"number": 7, "title": "Saved carts"}}, {"status": "In progress", "content": {"number": 3, "title": "Timeouts"}}, {"status": "Ready", "content": {"number": 9, "title": "Retry pay"}}]}'
STUB
  chmod +x "$stubs/glab" "$stubs/gh"
}

board 2
"$wip" "$f" >/dev/null 2>&1; assert_rc "under the limit pulls" 0 $?
assert_eq "next is the top ready card" "#7" "$(field .next.key)"
assert_eq "limit from the board" "board" "$(field .source)"
board 1
"$wip" "$f" >/dev/null 2>&1; assert_rc "at the limit refuses" 1 $?
assert_eq "no next card at the limit" "null" "$(field .next)"
board null
"$wip" "$f" >/dev/null 2>&1; assert_rc "no limit asks" 3 $?
"$wip" "$f" --limit 3 >/dev/null 2>&1; assert_rc "asked limit pulls" 0 $?
assert_eq "asked limit source" "asked" "$(field .source --limit 3)"
"$wip" "$f" --limit 1 >/dev/null 2>&1; assert_rc "asked limit refuses at the limit" 1 $?
"$wip" --wip "in PROGRESS" < "$f" --limit 3 >/dev/null 2>&1; assert_rc "stdin and case-blind column" 0 $?
"$wip" "$f" --wip Doing >/dev/null 2>&1; assert_rc "unknown column is usage" 2 $?
"$wip" "$f" --limit x >/dev/null 2>&1; assert_rc "bad limit is usage" 2 $?
printf '{}' > "$f"; "$wip" "$f" >/dev/null 2>&1; assert_rc "bad board is usage" 2 $?

write_stubs
out="$(PATH="$stubs:$PATH" "$read_board" --tracker gitlab)"; rc=$?
assert_rc "gitlab board reads" 0 $rc
assert_eq "gitlab columns in board order" "Ready,In progress" "$(jq -r '[.columns[].name] | join(",")' <<<"$out")"
assert_eq "gitlab zero limit is null" "null" "$(jq -r '.columns[0].limit' <<<"$out")"
printf '%s' "$out" | "$wip" >/dev/null 2>&1; assert_rc "gitlab board at its limit" 1 $?
out="$(PATH="$stubs:$PATH" "$read_board" --tracker github --project 1 --owner someone)"; rc=$?
assert_rc "github board reads" 0 $rc
assert_eq "github groups by status" "#7,#9" "$(jq -r '.columns[] | select(.name == "Ready") | [.cards[].key] | join(",")' <<<"$out")"
printf '%s' "$out" | "$wip" >/dev/null 2>&1; assert_rc "github board asks" 3 $?
"$read_board" --tracker github >/dev/null 2>&1; assert_rc "github needs project and owner" 2 $?
"$read_board" --tracker jira >/dev/null 2>&1; assert_rc "jira has no CLI path" 3 $?
finish
