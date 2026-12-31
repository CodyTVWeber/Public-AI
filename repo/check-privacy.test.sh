#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/test-lib.sh"
new_tmp
unset PRIVACY_REQUIRE_PATTERNS

script="$here/check-privacy.sh"
repo="$TMPROOT/repo"
new_repo "$repo"
mkdir -p "$repo/scripts"
cp "$script" "$repo/scripts/check-privacy.sh"
cp "$here/lib-privacy.sh" "$here/lib-privacy-scan.sh" "$repo/scripts/"
mkdir -p "$repo/repo/setup-repo/assets/scripts"
cp "$here/setup-repo/assets/scripts/default-branch.sh" "$repo/repo/setup-repo/assets/scripts/"
: > "$repo/.privacyallow"
git -C "$repo" add -- .
git -C "$repo" commit -q -m init

ticket="AB""C-12"
p1=555
p2=010
p3=0199
phone="$p1-$p2-$p3"
mail="someone""@example.test"
noreply="noreply""@example.test"
homedir="/Us""ers/someone/x"
semver="1.2"".3"
tagpin="somedb:42"".0"
pobox="P.O. B""ox 1234"
street="123 Maple ""Street"
zip=", TX 7""5001"

iso() {
  cp -R "$TMPROOT/repo" "$TMPROOT/repo-$1"
  repo="$TMPROOT/repo-$1"
  msg="$TMPROOT/msg-$1"
  export XDG_CONFIG_HOME="$TMPROOT/xdg-$1"
  pfile="$repo/.git/info/privacy-patterns"
  ufile="$XDG_CONFIG_HOME/public-ai/privacy-patterns"
}

run() { (cd "$repo" && scripts/check-privacy.sh "$@" 2>&1); }
stage() { printf '%s\n' "$2" > "$repo/$1"; git -C "$repo" add -- "$1"; }
reset() { git -C "$repo" reset -q; git -C "$repo" clean -fdq -- . ':!scripts' ':!.privacyallow'; : > "$repo/.privacyallow"; }

g_base() {
iso base
out="$(run)"; assert_rc "empty index passes" 0 $?

stage a.txt "plain generic text"
out="$(run)"; assert_rc "clean content passes" 0 $?
reset

stage a.txt "see $ticket for details"
out="$(run --content)"; rc=$?
assert_rc "ticket 2 digits blocked" 1 $rc
assert_contains "ticket reported with file and line" "$out" "a.txt:1"
reset
stage ac.txt "AC-1 holds, but $ticket still blocks"
out="$(run --content)"; assert_rc "AC id does not hide a ticket on the same line" 1 $?
reset
stage ac.txt "AC-1 the user sees the total"
out="$(run --content)"; assert_rc "acceptance-criteria id alone passes" 0 $?
reset

stage a.txt "see AB""C-7 for details"
out="$(run --content)"; assert_rc "ticket single digit blocked" 1 $?
reset

stage a.txt "uses SHA-256 and UTF-8 and ISO-8601 and ab-12 and px-4"
out="$(run --content)"; assert_rc "known tokens and lowercase pass" 0 $?
reset

stage a.txt "call $phone now"
out="$(run --content)"; assert_rc "phone blocked" 1 $?
assert_contains "phone label" "$out" "phone number"
reset

stage a.txt "write to $mail"
out="$(run --content)"; assert_contains "email label" "$out" "email address"
reset

stage a.txt "path $homedir"
out="$(run --content)"; assert_contains "home path label" "$out" "home directory path"
reset

stage a.txt "box $pobox"
out="$(run --content)"; assert_contains "po box label" "$out" "po box"
reset

stage a.txt "lives at $street"
out="$(run --content)"; assert_contains "street label" "$out" "street address"
reset

stage a.txt "Springfield$zip"
out="$(run --content)"; assert_contains "city state zip label" "$out" "city state zip"
reset

stage a.txt "pin $semver here"
out="$(run --content)"; assert_contains "semver label" "$out" "semver pin"
reset

skipflag="-Dskip""Tests"
stage a.txt "build with $skipflag first"
out="$(run --content)"; assert_contains "test skip flag is a stack clue" "$out" "stack clue: test or coverage skip"
reset

covtool="jaco""co"
stage a.txt "turn off $covtool gates"
out="$(run --content)"; assert_rc "coverage tool name blocked" 1 $?
reset

cloudvar="AWS""_DEFAULT_REGION"
stage a.txt "export $cloudvar=x"
out="$(run --content)"; assert_contains "cloud env var is a stack clue" "$out" "stack clue: cloud provider env var"
reset

stage a.txt "skip tests with the build tool's own options; the script sets its region"
out="$(run --content)"; assert_rc "tool-neutral wording passes" 0 $?
reset
mkdir -p "$repo/vendor"
printf 'version ^vendor/\n' > "$repo/.privacyexempt"
stage vendor/lock.txt "pin $semver here"
out="$(run --content)"; assert_rc "exempt path skips version checks" 0 $?
stage vendor/t.txt "see $ticket"
out="$(run --content)"; assert_rc "version exempt still blocks tickets" 1 $?
rm -f "$repo/.privacyexempt"
reset

stage a.txt "service uses $tagpin today"
out="$(run --content)"; assert_contains "image-tag style pin outside docker" "$out" "image-tag style pin"
reset

stage a.txt "ratio is 1.5 and time 12:30 and host:8080."
out="$(run --content)"; assert_rc "non-pin colon numbers pass" 0 $?
reset

printf '%s\n' "tagpin allowed: $tagpin" > "$repo/b.txt"
printf '%s\n' 'tagpin allowed' > "$repo/.privacyallow"
git -C "$repo" add -- b.txt
out="$(run --content)"; assert_rc ".privacyallow drops flagged line" 0 $?
reset

mkdir -p "$repo/dir with space"
stage "dir with space/file name.txt" "call $phone"
out="$(run --content)"; rc=$?
assert_rc "spaces in path scanned" 1 $rc
assert_contains "spaces in path reported" "$out" "dir with space/file name.txt:1"
reset

stage "ok name.txt" "fine"
out="$(run --paths)"; assert_rc "paths: clean name with space passes" 0 $?
reset

stage "$ticket-notes.txt" "fine"
out="$(run --paths)"; rc=$?
assert_rc "paths: ticket in name blocked" 1 $rc
assert_contains "paths: reports name" "$out" "$ticket-notes.txt"
out="$(run --content)"; assert_rc "content mode ignores names" 0 $?
reset
}
par base g_base

g_msg() {
iso msg
printf 'fix: tidy parser\n\n# a comment line with %s\nbody line\n' "$ticket" > "$msg"
out="$(run --message "$msg")"; assert_rc "message: comment lines ignored" 0 $?
printf 'fix: tidy parser for %s\n' "$ticket" > "$msg"
out="$(run --message "$msg")"; rc=$?
assert_rc "message: ticket blocked" 1 $rc
assert_contains "message: location" "$out" "message:1"
printf 'fix: tidy\n\nCo-Authored-By: Helper <%s>\n' "$noreply" > "$msg"
out="$(run --message "$msg")"; assert_rc "message: trailer email tolerated" 0 $?
printf 'fix: mail %s\n' "$mail" > "$msg"
out="$(run --message "$msg")"; assert_rc "message: body email blocked" 1 $?
out="$(run --message "$TMPROOT/missing")"; assert_rc "message: missing file" 3 $?
printf 'fix: tidy parser [A""B2-34]\n' | sed 's/""//' > "$msg"
out="$(run --message "$msg")"; rc=$?
assert_rc "message: key with digit in project part blocked" 1 $rc
assert_contains "message: reason names the fix" "$out" "never carry private tracker ids"
printf 'fix: tidy\n\nbody mentions A""B2-34\n' | sed 's/""//' > "$msg"
out="$(run --message "$msg")"; assert_rc "message: key in body blocked" 1 $?
printf 'fix: tidy parser\n\nbody with SHA-256, UTF-8, ISO-8601, RFC-2119, and AC-1\n' > "$msg"
out="$(run --message "$msg")"; assert_rc "message: known tokens allowed" 0 $?
printf 'fix: tidy parser\n' > "$msg"
out="$(run --message "$msg")"; assert_rc "message: plain subject allowed" 0 $?

out="$(run --bogus)"; assert_rc "bad flag" 2 $?
out="$(cd "$TMPROOT" && "$script" 2>&1)"; assert_rc "outside repo" 3 $?

stage a.txt "works at acme""corp"
out="$(run --content)"; assert_rc "employer check off by default" 0 $?
out="$(cd "$repo" && PRIVACY_EMPLOYER_PATTERN='acmecorp' scripts/check-privacy.sh --content 2>&1)"; rc=$?
assert_rc "employer pattern via env" 1 $rc
assert_contains "employer label" "$out" "employer name"
reset
}
par msg g_msg

g_pfile() {
iso pfile
mkdir -p "$repo/.git/info"
stage a.txt "plain text"
out="$(run --content)"; assert_contains "missing patterns file warns" "$out" "no local patterns file"
assert_rc "missing patterns file does not block" 0 $?
reset

printf '# nomatchword\n\n   \nzorb''co[a-z]*\n' > "$pfile"
stage a.txt "plain text and nomatchword"
out="$(run --content)"; rc=$?
assert_rc "patterns file: comment and blank lines are not patterns" 0 $rc
assert_not_contains "patterns file present: no warning" "$out" "no local patterns file"
reset
stage a.txt "joined zorb""cocorp today"
out="$(run --content)"; rc=$?
assert_rc "local pattern blocks content" 1 $rc
assert_contains "local pattern label" "$out" "local pattern"
reset
stage "zorb""co-notes.txt" "fine"
out="$(run --paths)"; assert_rc "local pattern blocks file names" 1 $?
reset
printf 'fix: tidy zorb''cocorp parser\n' > "$msg"
out="$(run --message "$msg")"; assert_rc "local pattern blocks messages" 1 $?

printf '(\n' > "$pfile"
stage a.txt "plain text"
out="$(run --content)"; rc=$?
assert_rc "invalid pattern blocks" 1 $rc
assert_contains "invalid pattern named" "$out" "invalid regex"
reset

rm -f "$pfile"
stage a.txt "plain text"
out="$(run --strict --content)"; rc=$?
assert_rc "strict: missing patterns file blocks" 1 $rc
assert_contains "strict: names the file" "$out" "info/privacy-patterns"
out="$(cd "$repo" && PRIVACY_REQUIRE_PATTERNS=1 scripts/check-privacy.sh --content 2>&1)"; assert_rc "env: missing patterns file blocks" 1 $?
out="$(cd "$repo" && PRIVACY_REQUIRE_PATTERNS=1 scripts/check-privacy.sh --message "$msg" 2>&1)"; assert_rc "env: message mode blocks too" 1 $?
printf 'zorb''co[a-z]*\n' > "$pfile"
out="$(cd "$repo" && PRIVACY_REQUIRE_PATTERNS=1 scripts/check-privacy.sh --content 2>&1)"; assert_rc "env: file present passes" 0 $?
out="$(run --strict --content)"; assert_rc "strict: file present passes" 0 $?
rm -f "$pfile"
printf 'risk: none\n' > "$repo/.mr-size"
out="$(run --content)"; rc=$?
assert_rc "risk none: missing patterns file blocks" 1 $rc
assert_contains "risk none: names the file" "$out" "info/privacy-patterns"
printf 'risk: low\n' > "$repo/.mr-size"
out="$(run --content)"; assert_rc "risk low: missing patterns file only warns" 0 $?
printf 'zorb''co[a-z]*\n' > "$pfile"
printf 'risk: none\n' > "$repo/.mr-size"
out="$(run --content)"; assert_rc "risk none: file present passes" 0 $?
rm -f "$pfile" "$repo/.mr-size"
reset
}
par pfile g_pfile

g_ufile() {
iso ufile
mkdir -p "$XDG_CONFIG_HOME/public-ai"
rm -f "$pfile" "$ufile"
stage a.txt "joined zorb""cocorp and quxl""abs today"
out="$(run --content)"; assert_contains "neither file: warning names both" "$out" "info/privacy-patterns or $ufile"
assert_rc "neither file, non-strict: warns only" 0 $?
out="$(run --strict --content)"; rc=$?
assert_rc "neither file, strict: blocks" 1 $rc
assert_contains "strict block names the user-level file" "$out" "$ufile"
reset

printf '# quxl''abs\n\n  \nzorb''co[a-z]*\n' > "$ufile"
stage a.txt "joined zorb""cocorp today"
out="$(run --strict --content)"; rc=$?
assert_rc "user-level file alone blocks a match" 1 $rc
assert_contains "user-level match has the local pattern label" "$out" "local pattern"
assert_not_contains "user-level file present: no warning" "$out" "no local patterns file"
assert_not_contains "match output never prints the pattern text" "$out" 'co[a-z]*'
reset
stage a.txt "plain text and quxl""abs here"
out="$(run --strict --content)"; assert_rc "user-level file: comments and blanks are not patterns" 0 $?
reset

rm -f "$ufile"
printf 'quxl''abs[a-z]*\n' > "$pfile"
stage a.txt "joined quxl""absland today"
out="$(run --strict --content)"; assert_rc "per-clone file alone still blocks a match" 1 $?
reset

printf 'zorb''co[a-z]*\n' > "$ufile"
stage a.txt "joined zorb""cocorp today"
out="$(run --content)"; assert_rc "both files: user-level pattern applies" 1 $?
reset
stage a.txt "joined quxl""absland today"
out="$(run --content)"; assert_rc "both files: per-clone pattern applies" 1 $?
reset

printf '(\n' > "$ufile"
stage a.txt "plain text"
out="$(run --content)"; rc=$?
assert_rc "invalid user-level pattern blocks" 1 $rc
assert_contains "invalid user-level pattern names its file" "$out" "invalid regex in $ufile"
rm -f "$ufile" "$pfile"
reset
}
par ufile g_ufile

g_alt() {
iso alt
alt="$TMPROOT/alt-patterns"
printf 'zorb''co[a-z]*\n' > "$alt"
stage a.txt "joined zorb""cocorp today"
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$alt" scripts/check-privacy.sh --strict --content 2>&1)"; assert_rc "env override path blocks a match" 1 $?
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$TMPROOT/absent" scripts/check-privacy.sh --strict --content 2>&1)"; rc=$?
assert_rc "env override to a missing file, strict: blocks" 1 $rc
assert_contains "env override path is named" "$out" "$TMPROOT/absent"
reset

home2="$TMPROOT/home2"
mkdir -p "$home2/.config/public-ai"
printf 'zorb''co[a-z]*\n' > "$home2/.config/public-ai/privacy-patterns"
stage a.txt "joined zorb""cocorp today"
out="$(cd "$repo" && unset XDG_CONFIG_HOME && HOME="$home2" scripts/check-privacy.sh --strict --content 2>&1)"; assert_rc "HOME fallback path blocks a match" 1 $?
reset
}
par alt g_alt

g_pins() {
iso pins
stage a.txt "uses actions/checkout@v""9 here"
out="$(run --content)"; assert_contains "action pin label" "$out" "action version pin"
reset
stage a.txt "model zeta-7"".3 here"
out="$(run --content)"; assert_contains "model token label" "$out" "model version token"
reset
stage a.txt "see zeta-7 and SHA-256 and PDF-1.4 and ab-cd"
out="$(run --content)"; assert_rc "model token ignores non-versions and standards" 0 $?
reset

stage a.txt ".a{font-size:1.6rem;margin:0.5em;line-height:1.25;opacity:.5;flex:1.5;width:calc(100% - 2px)}"
out="$(run --content)"; assert_rc "css values are not version pins" 0 $?
reset
stage a.txt "react 18"".2.0"
out="$(run --content)"; assert_contains "real semver pin still blocked" "$out" "semver pin"
reset
stage a.txt "<ver""sion>9"".9.9</ver""sion> and image ""somedb:42"".0 and opacity ""somedb:42"".0"
out="$(run --content)"; assert_contains "maven and image-tag pins still blocked" "$out" "image-tag style pin"
assert_contains "version element still blocked" "$out" "version element"
reset
stage a.txt "tool:1"".2"
out="$(run --content)"; assert_contains "unitless tool:x.y still blocked" "$out" "image-tag style pin"
reset
}
par pins g_pins

g_bump() {
iso bump
grep 'bump public-ai-sync' "$here/../.privacyallow" > "$repo/.privacyallow"
printf '%s\n' "chore: bump public-ai-sync 0.0"".35" > "$msg"
out="$(run --message "$msg")"; assert_rc "own-package bump message passes" 0 $?
printf '%s\n' "chore(deps): bump public-ai-sync 0.0"".35" > "$msg"
out="$(run --message "$msg")"; assert_rc "scoped own-package bump passes" 0 $?
printf '%s\n' "chore: bump other-lib 0.0"".35" > "$msg"
out="$(run --message "$msg")"; assert_rc "other package bump blocked" 1 $?
printf '%s\n' "chore: bump public-ai-sync 0.0"".35 and react 18"".2.0" > "$msg"
out="$(run --message "$msg")"; assert_rc "own bump allow is anchored" 1 $?
reset
}
par bump g_bump

g_allowfile() {
iso allowfile
mkdir -p "$repo/tests"
fixture="tests/fix.txt"
allow_fix="file $fixture # fake data for the scanner test"
stage_fixture() { mkdir -p "$repo/tests"; stage "$fixture" "$1"; stage .privacyallow "$2"; }
stage_other() { mkdir -p "$repo/tests"; stage tests/other.txt "$1"; }
strict_on() { printf 'risk: none\n' > "$repo/.mr-size"; }
printf 'xyzzy[a-z]*\n' > "$pfile"

stage_fixture "see $ticket and $mail" "$allow_fix"
out="$(run)"; rc=$?
assert_rc "file entry exempts ticket and email shapes" 0 $rc
assert_contains "added entry prints a notice" "$out" "NOTICE"
assert_contains "notice lists the entry" "$out" "$fixture"
reset

stage_fixture "see $ticket" "$allow_fix"
stage_other "see $ticket"
out="$(run)"; assert_rc "other files stay blocked" 1 $?
reset

stage_fixture "call $phone about $ticket" "$allow_fix"
out="$(run)"; rc=$?
assert_rc "file entry does not exempt other shapes" 1 $rc
assert_contains "phone still reported" "$out" "phone number"
reset

mkdir -p "$XDG_CONFIG_HOME/public-ai"
printf 'zorb''co[a-z]*\n' > "$ufile"
stage_fixture "see $ticket and zorb""cocorp" "$allow_fix"
out="$(run)"; rc=$?
assert_rc "user-level patterns still apply to an allowed file" 1 $rc
assert_contains "allowed file local pattern label" "$out" "local pattern"
reset

alt2="$TMPROOT/alt2-patterns"
printf 'quxl''abs[a-z]*\n' > "$alt2"
stage a.txt "joined zorb""cocorp today"
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$alt2" scripts/check-privacy.sh --content 2>&1)"
assert_rc "env file does not replace the user-level file" 1 $?
reset
stage a.txt "joined quxl""absland today"
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$alt2" scripts/check-privacy.sh --content 2>&1)"
assert_rc "env file adds its own patterns" 1 $?
reset
stage a.txt "plain text"
out="$(cd "$repo" && PUBLIC_AI_PRIVACY_PATTERNS="$TMPROOT/empty-none" scripts/check-privacy.sh --strict --content 2>&1)"
assert_rc "env pointing nowhere leaves the user-level file in force" 0 $?
rm -f "$ufile"
reset

for bad in "file tests/*.txt # glob" "file tests # directory" "file src/fix.txt # not a test path" \
  "file $fixture" "file /tests/fix.txt # absolute" "file tests/../tests/fix.txt # dotdot" "file tests/missing.txt # absent"; do
  stage_fixture "see $ticket" "$bad"
  out="$(run)"; rc=$?
  assert_rc "invalid entry blocked: $bad" 1 $rc
  assert_contains "invalid entry named: $bad" "$out" "$bad"
  reset
done

stage a.txt "plain text"
out="$(run)"; assert_not_contains "no notice when the allow list is untouched" "$out" "NOTICE"
reset

stage_fixture "see $ticket" "$allow_fix"
strict_on
out="$(run)"; assert_rc "strict: entry whose file has a shape passes" 0 $?
reset
stage_fixture "plain text only" "$allow_fix"
strict_on
out="$(run)"; rc=$?
assert_rc "strict: pointless entry blocks" 1 $rc
assert_contains "strict: pointless entry explained" "$out" "pointless"
reset
stage .privacyallow "some-fixture-regex"
strict_on
out="$(run)"; rc=$?
assert_rc "strict: new regex entry blocks" 1 $rc
assert_contains "strict: regex entry explained" "$out" "new regex entries"
reset
stage .privacyallow "some-fixture-regex"
out="$(run)"; rc=$?
assert_rc "non-strict: new regex entry passes with a notice" 0 $rc
assert_contains "non-strict regex notice" "$out" "NOTICE"
rm -f "$pfile"
reset
}
par allowfile g_allowfile

finish
