#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

lint="$here/lint-docs.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
mkdir -p "$repo/docs/log"
printf 'The cache holds sessions for an hour.\n' > "$repo/docs/cache.md"
printf 'Date: 2026-01-05\n\nAs of 2026-01-05 the cache holds sessions for ten minutes.\n' > "$repo/docs/log/2026-01-05-cache-ttl.md"
git -C "$repo" add -A
git -C "$repo" commit -qm base

run() { (cd "$repo" && "$lint" "$@" 2>&1); }

out="$(run)"; rc=$?
assert_rc "clean tree passes" 0 $rc
assert_eq "clean tree json" '{"violations":[]}' "$out"

printf 'The cache holds sessions for an hour.\nThe cache previously held them for ten minutes.\n' > "$repo/docs/cache.md"
out="$(run)"; rc=$?
assert_rc "time-relative added line fails" 1 $rc
assert_contains "term file reported" "$out" '"file":"docs/cache.md"'
assert_contains "rule named" "$out" "current-doc-time-relative"
assert_contains "line number" "$out" '"line":2'

printf 'The cache holds sessions for an hour.\nThe cache keeps sessions in memory.\n' > "$repo/docs/cache.md"
out="$(run)"; assert_rc "present-tense edit passes" 0 $?

git -C "$repo" checkout -q -- docs/cache.md
printf 'Sessions expire after an hour. Use the helper that is no longer needed.\n' > "$repo/docs/new.md"
out="$(run)"; rc=$?
assert_rc "untracked current doc scanned" 1 $rc
assert_contains "untracked reported" "$out" "docs/new.md"
rm "$repo/docs/new.md"

printf 'Date: 2026-01-05\n\nAs of 2026-01-05 the cache holds sessions for twenty minutes.\n' > "$repo/docs/log/2026-01-05-cache-ttl.md"
out="$(run)"; rc=$?
assert_rc "dated doc edit fails" 1 $rc
assert_contains "dated edit named" "$out" "dated-doc-edited"

git -C "$repo" checkout -q -- docs/log/2026-01-05-cache-ttl.md
printf 'Date: 2026-01-05\n\nAs of 2026-01-05 the cache holds sessions for ten minutes.\n\n' > "$repo/docs/log/2026-01-05-cache-ttl.md"
out="$(run)"; assert_rc "whitespace-only dated edit passes" 0 $?

git -C "$repo" checkout -q -- docs/log/2026-01-05-cache-ttl.md
rm "$repo/docs/log/2026-01-05-cache-ttl.md"
out="$(run)"; rc=$?
assert_rc "dated doc delete fails" 1 $rc
assert_contains "dated delete named" "$out" "dated-doc-deleted"
git -C "$repo" checkout -q -- docs/log/2026-01-05-cache-ttl.md

printf 'Date: 2026-02-01\n\nAs of 2026-02-01 sessions last twenty minutes. Supersedes: docs/log/2026-01-05-cache-ttl.md\n' > "$repo/docs/log/2026-02-01-cache-ttl.md"
out="$(run)"; assert_rc "new dated doc with header passes" 0 $?

printf 'As of 2026-02-01 sessions last twenty minutes.\n' > "$repo/docs/log/2026-02-01-cache-ttl.md"
out="$(run)"; rc=$?
assert_rc "dated doc without header fails" 1 $rc
assert_contains "missing header named" "$out" "dated-doc-missing-date"

printf 'Date: 2026-03-01\n\nAs of 2026-02-01 sessions last twenty minutes.\n' > "$repo/docs/log/2026-02-01-cache-ttl.md"
out="$(run)"; rc=$?
assert_rc "dated doc with wrong header date fails" 1 $rc
assert_contains "mismatch named" "$out" "dated-doc-date-mismatch"
rm "$repo/docs/log/2026-02-01-cache-ttl.md"

printf '## Release notes\nPreviously the cache was ten minutes.\n' > "$repo/CHANGELOG.md"
out="$(run)"; assert_rc "changelog skipped" 0 $?
rm "$repo/CHANGELOG.md"

printf 'Currently unsupported.\n' > "$repo/docs/other.md"
out="$(DOCS_LINT_SKIP=1 run)"; assert_rc "skip env passes" 0 $?
out="$(DOCS_LINT_SKIP_PATHS='^docs/other\.md$' run)"; assert_rc "skip paths passes" 0 $?
rm "$repo/docs/other.md"

printf 'The cache previously held ten minutes.\n' > "$repo/docs/hooked.md"
printf 'Fine sentence.\n' > "$repo/docs/other-clean.md"
adapter="$here/lint/adapters/claude/lint-docs.sh"
hook() { printf '{"tool_input":{"file_path":"%s"}}' "$1" | (cd "$repo" && "$adapter" 2>&1); }
file_mode() { (cd "$repo" && "$lint" --file "$1" 2>/dev/null); }
out="$(file_mode "$repo/docs/hooked.md")"; rc=$?
assert_rc "core --file flags the file" 1 $rc
assert_contains "core --file reports JSON" "$out" "current-doc-time-relative"
out="$(file_mode "$repo/docs/other-clean.md")"; assert_rc "core --file ignores other files" 0 $?
assert_eq "core --file clean JSON" '{"violations":[]}' "$out"
"$lint" --file >/dev/null 2>&1; assert_rc "core --file needs a path" 2 $?
out="$(hook "$repo/docs/hooked.md")"; rc=$?
assert_rc "hook flags the edited file" 2 $rc
assert_contains "hook names rule" "$out" "docs/hooked.md"
out="$(hook "$repo/docs/other-clean.md")"; assert_rc "hook ignores other files' violations" 0 $?
out="$(hook "$repo/docs/script.sh")"; assert_rc "hook ignores non-markdown" 0 $?
out="$(printf '{}' | (cd "$repo" && "$adapter" 2>&1))"; assert_rc "hook without path passes" 0 $?
rm "$repo/docs/hooked.md" "$repo/docs/other-clean.md"

out="$(run bogus-ref)"; assert_rc "bad base is usage error" 2 $?
out="$(cd "$TMPROOT" && "$lint" 2>&1)"; assert_rc "outside repo exits 3" 3 $?

printf 'Id: 4\n\nFourth historical note.\n' > "$repo/doc-4.md"
out="$(run)"; assert_rc "untracked doc-4 with id passes" 0 $?
printf 'Fourth historical note.\n' > "$repo/doc-4.md"
out="$(run)"; rc=$?
assert_rc "doc without id fails" 1 $rc
assert_contains "missing id rule" "$out" "dated-doc-missing-id"
printf 'Id: 5\n\nFourth historical note.\n' > "$repo/doc-4.md"
out="$(run)"; rc=$?
assert_rc "doc id mismatch fails" 1 $rc
assert_contains "id mismatch rule" "$out" "dated-doc-id-mismatch"
rm "$repo/doc-4.md"

printf 'Id: 3\n\nThird note.\n' > "$repo/doc-3.md"
git -C "$repo" add doc-3.md
git -C "$repo" commit -qm doc3
printf 'Id: 3\n\nThird note changed.\n' > "$repo/doc-3.md"
out="$(run)"; rc=$?
assert_rc "committed doc edit fails" 1 $rc
assert_contains "doc edit rule" "$out" "dated-doc-edited"
git -C "$repo" checkout -q -- doc-3.md
printf 'Id: 3\n\nThird note.  \n' > "$repo/doc-3.md"
out="$(run)"; assert_rc "doc whitespace edit passes" 0 $?
git -C "$repo" checkout -q -- doc-3.md
git -C "$repo" rm -q doc-3.md
out="$(run)"; rc=$?
assert_rc "committed doc delete fails" 1 $rc
assert_contains "doc delete rule" "$out" "dated-doc-deleted"
git -C "$repo" checkout -q HEAD -- doc-3.md 2>/dev/null || git -C "$repo" reset -q HEAD doc-3.md && git -C "$repo" checkout -q -- doc-3.md

mkdir -p "$repo/docs/log/2026-01-05"
printf 'Date: 2026-01-05\n\nFolder note.\n' > "$repo/docs/log/2026-01-05/note.md"
git -C "$repo" add docs/log/2026-01-05/note.md
git -C "$repo" commit -qm folder-note
printf 'Date: 2026-01-05\n\nFolder note edited.\n' > "$repo/docs/log/2026-01-05/note.md"
out="$(run)"; rc=$?
assert_rc "folder dated edit fails" 1 $rc
assert_contains "folder edit rule" "$out" "dated-doc-edited"
git -C "$repo" checkout -q -- docs/log/2026-01-05/note.md
printf 'Folder note.\n' > "$repo/docs/log/2026-01-05/other.md"
out="$(run)"; rc=$?
assert_rc "folder missing date fails" 1 $rc
assert_contains "folder missing date" "$out" "dated-doc-missing-date"
printf 'Date: 2026-01-06\n\nFolder note.\n' > "$repo/docs/log/2026-01-05/other.md"
out="$(run)"; rc=$?
assert_rc "folder date mismatch fails" 1 $rc
assert_contains "folder date mismatch" "$out" "dated-doc-date-mismatch"
rm -f "$repo/docs/log/2026-01-05/other.md"

mkdir -p "$repo/docs/plans/2026/12"
printf '# Plan\n\nLive step one.\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
git -C "$repo" add docs/plans/2026/12/2026-12-01_topic.md
git -C "$repo" commit -qm live-plan
printf '# Plan\n\nLive step two.\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
out="$(run)"; assert_rc "plans path edit passes" 0 $?

printf '# Plan\n\n| Slice | Scope |\n| --- | --- |\n| one | rename helpers, see !42 |\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
out="$(run)"; rc=$?
assert_rc "id without status passes" 0 $rc

printf '# Plan\n\n| Slice | Status |\n| --- | --- |\n| one | !42 merged |\n| two | PR 7 is blocked |\n| three | #9 open |\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
out="$(run)"; rc=$?
assert_rc "table id with status fails" 1 $rc
assert_contains "copied status rule" "$out" "plan-table-copied-status"
assert_contains "first row line" "$out" '"line":5'
assert_contains "third row line" "$out" '"line":7'
assert_contains "source of truth hint" "$out" "!42 merged"

printf '# Plan\n\n| Slice | Status |\n| --- | --- |\n| one | ready to start |\n| two | see the [notes](#2-design) |\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
out="$(run)"; rc=$?
assert_rc "status without id and anchors pass" 0 $rc

printf '# Plan\n\nOpen question: is !42 merged yet?\n' > "$repo/docs/plans/2026/12/2026-12-01_topic.md"
out="$(run)"; assert_rc "prose outside a table passes" 0 $?

printf '# Notes\n\n| Slice | Status |\n| --- | --- |\n| one | !42 merged |\n' > "$repo/docs/notes.md"
out="$(run)"; assert_rc "non-plan doc table passes" 0 $?
rm -f "$repo/docs/notes.md"

git -C "$repo" checkout -q -- docs/plans/2026/12/2026-12-01_topic.md

finish
