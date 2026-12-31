#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/fixtures.sh"
new_tmp
unset PUBLIC_AI_DIR

tool="$TMPROOT/tool"; make_tool_pack "$tool"
git -C "$tool" init -q; git -C "$tool" config user.name t; git -C "$tool" config user.email t.example
git -C "$tool" add -- .; git -C "$tool" commit -qm tool
sha="$(git -C "$tool" rev-parse HEAD)"
BS="$tool/repo/setup-repo/scripts/bootstrap.sh"; VR="$tool/repo/setup-repo/scripts/verify-repo.sh"
rules="$tool/shared"
drift_of() { jq -r --arg p "$2" '[.drift[] | select(.path == $p) | .status] | join(",")' <<<"$1"; }
hash_of() { shasum -a 256 "$1" | cut -d' ' -f1; }
apply() { apply_skills_none "$@"; }
use_tool() {
  cp -R "$TMPROOT/tool" "$TMPROOT/tool-$1"
  tool="$TMPROOT/tool-$1"
  BS="$tool/repo/setup-repo/scripts/bootstrap.sh"; VR="$tool/repo/setup-repo/scripts/verify-repo.sh"
  rules="$tool/shared"
}

tpl="$TMPROOT/tpl-target"; go_bare "$tpl"; apply "$tpl" >/dev/null

g_fresh() {
use_tool fresh
a="$TMPROOT/fresh"; cp -R "$TMPROOT/tpl-target" "$a"
record="$a/.ai/guardrails.json"
assert_eq "record stamps the source commit" "$sha" "$(jq -r .source_sha "$record")"
assert_eq "record hashes each installed file" "$(hash_of "$a/.ai/rules/clean-code.md")" "$(jq -r '.files[".ai/rules/clean-code.md"].hash' "$record")"
assert_eq "record covers scripts too" "true" "$(jq -r '.files | has("scripts/clean-code/post-git-check.sh")' "$record")"
json="$("$VR" "$a" 2>/dev/null)"; assert_rc "fresh install verifies" 0 $?
assert_eq "no drift" "[]" "$(jq -c .drift <<<"$json")"
assert_eq "drift check passes" "pass" "$(status_of "$json" drift)"
}
par fresh g_fresh

g_retired_copy() {
use_tool retired
a="$TMPROOT/retired"; cp -R "$TMPROOT/tpl-target" "$a"
record="$a/.ai/guardrails.json"
jq '.files[".ai/rules/clean-code.md"].source = "assets/rules/clean-code.md"
  | .files[".ai/rules/ban-comments.md"].source = "repo/setup-repo/assets/rules/ban-comments.md"' "$record" > "$record.new"
mv "$record.new" "$record"
assert_eq "record from the retired copy folder has no drift" "[]" "$(jq -c .drift <<<"$("$VR" "$a" 2>/dev/null)")"
printf 'upstream change\n' >> "$rules/clean-code.md"
assert_eq "retired source follows the shared rule" "changed-upstream" "$(drift_of "$("$VR" "$a" 2>/dev/null)" .ai/rules/clean-code.md)"
}
par retired g_retired_copy

g_drift() {
use_tool drift
a="$TMPROOT/drift"; cp -R "$TMPROOT/tpl-target" "$a"
printf 'upstream change\n' >> "$rules/clean-code.md"
printf 'my edit\n' >> "$a/.ai/rules/ban-comments.md"
rm "$a/.ai/rules/small-mrs.md"
json="$("$VR" "$a" 2>/dev/null)"; assert_rc "a missing file fails verify" 1 $?
assert_eq "changed-upstream reported" "changed-upstream" "$(drift_of "$json" .ai/rules/clean-code.md)"
assert_eq "modified-locally reported" "modified-locally" "$(drift_of "$json" .ai/rules/ban-comments.md)"
assert_eq "missing reported" "missing" "$(drift_of "$json" .ai/rules/small-mrs.md)"
assert_eq "drift check fails on missing" "fail" "$(status_of "$json" drift)"

}
par drift g_drift

g_chain() {
use_tool chain
a="$TMPROOT/chain"; cp -R "$TMPROOT/tpl-target" "$a"
record="$a/.ai/guardrails.json"
printf 'upstream change\n' >> "$rules/clean-code.md"
printf 'my edit\n' >> "$a/.ai/rules/ban-comments.md"
rm "$a/.ai/rules/small-mrs.md"
mine="$(cat "$a/.ai/rules/ban-comments.md")"
out="$(apply "$a")"
assert_eq "plain apply keeps the upstream-changed file" "false" "$(cmp -s "$rules/clean-code.md" "$a/.ai/rules/clean-code.md" && echo true || echo false)"
assert_contains "plain apply points at --upgrade" "$(jq -r '.steps[] | select(.path == ".ai/rules/clean-code.md") | .reason' <<<"$out")" "--upgrade"
[ -e "$a/.ai/rules/small-mrs.md" ] && ok || bad "missing file is recreated"

out="$(apply "$a" --upgrade)"; assert_rc "upgrade ok" 0 $?
assert_eq "upgrade takes the changed-upstream file" "true" "$(cmp -s "$rules/clean-code.md" "$a/.ai/rules/clean-code.md" && echo true || echo false)"
assert_eq "upgrade leaves the local edit alone" "$mine" "$(cat "$a/.ai/rules/ban-comments.md")"
assert_contains "upgrade reports the kept file" "$(jq -r '.notes | join(" ")' <<<"$out")" ".ai/rules/ban-comments.md"
assert_eq "kept file is a manual step" "manual" "$(jq -r '.steps[] | select(.path == ".ai/rules/ban-comments.md") | .action' <<<"$out")"
json="$("$VR" "$a" 2>/dev/null)"; assert_rc "verify after upgrade" 0 $?
assert_eq "only the local edit still drifts" ".ai/rules/ban-comments.md modified-locally" "$(jq -r '[.drift[] | .path + " " + .status] | join(",")' <<<"$json")"
assert_eq "record hash follows the upgrade" "$(hash_of "$rules/clean-code.md")" "$(jq -r '.files[".ai/rules/clean-code.md"].hash' "$record")"
assert_eq "drift check warns" "warn" "$(status_of "$json" drift)"

out="$(apply "$a" --upgrade)"
assert_eq "second upgrade writes nothing" "" "$(jq -r '[.steps[] | select(.action == "create" or .action == "merge") | .id] | join(" ")' <<<"$out")"

apply "$a" --upgrade --force >/dev/null
assert_eq "force overwrites the local edit" "true" "$(cmp -s "$rules/ban-comments.md" "$a/.ai/rules/ban-comments.md" && echo true || echo false)"
assert_eq "no drift after force" "[]" "$(jq -c .drift <<<"$("$VR" "$a" 2>/dev/null)")"

}
par chain g_chain

g_mrsize() {
use_tool mrsize
a="$TMPROOT/mrsize"; cp -R "$TMPROOT/tpl-target" "$a"
printf 'second upstream change\n' >> "$tool/repo/setup-repo/assets/scripts/check-mr-size.sh"
printf 'edit\n' >> "$a/scripts/clean-code/check-mr-size.sh"
json="$("$VR" "$a" 2>/dev/null)"
assert_eq "local edit wins over upstream change" "modified-locally" "$(drift_of "$json" scripts/clean-code/check-mr-size.sh)"
}
par mrsize g_mrsize


g_local() {
use_tool local
b="$TMPROOT/local"; go_bare "$b"
apply "$b" --local >/dev/null
lrec="$b/.git/info/local-guardrails.json"
assert_eq "local record stamps the commit" "$sha" "$(jq -r .source_sha "$lrec")"
printf 'more\n' >> "$rules/small-mrs.md"
assert_eq "local drift reported" "changed-upstream" "$(drift_of "$("$VR" "$b" 2>/dev/null)" .ai/rules/small-mrs.md)"
apply "$b" --local --upgrade >/dev/null
assert_eq "local upgrade applies" "true" "$(cmp -s "$rules/small-mrs.md" "$b/.ai/rules/small-mrs.md" && echo true || echo false)"
assert_eq "local tree stays clean" "" "$(git -C "$b" status --porcelain --untracked-files=all)"
}
par local g_local

g_nogit() {
use_tool nogit
n="$TMPROOT/nogit"; mkdir -p "$n"; cp -R "$tool/repo" "$tool/shared" "$n/"
c="$TMPROOT/unknown"; go_bare "$c"
"$n/repo/setup-repo/scripts/bootstrap.sh" "$c" --apply --yes --skills none >/dev/null 2>&1
assert_eq "no source commit records unknown" "unknown" "$(jq -r .source_sha "$c/.ai/guardrails.json")"
}
par nogit g_nogit

g_onewriter() {
use_tool onewriter
pub="$TMPROOT/pub"; real="$here/../../../.."
mkdir -p "$pub/repo/ai-risk" "$pub/repo/guard/adapters/claude" "$pub/repo/setup-repo"
cp "$real/repo/check-privacy.sh" "$real/repo/lib-privacy.sh" "$real/repo/lib-privacy-scan.sh" "$real/repo/install-hooks.sh" "$pub/repo/"
cp "$real/repo/guard/git-approval-guard.sh" "$real/repo/guard/research-ref.sh" "$pub/repo/guard/"
cp "$real/repo/guard/adapters/claude/git-approval-guard.sh" "$real/repo/guard/adapters/claude/research-ref.sh" "$pub/repo/guard/adapters/claude/"
w="$pub/repo/setup-repo"; cp -R "$tool/repo/setup-repo/." "$w/"; cp -R "$tool/shared" "$pub/shared"
mv "$w/scripts/install.sh" "$w/scripts/install.real"
printf '#!/usr/bin/env bash\nprintf "%%s\\n" "$*" >> "%s/install.log"\nexec "$(dirname "$0")/install.real" "$@"\n' "$TMPROOT" > "$w/scripts/install.sh"
chmod +x "$w/scripts/install.sh"
d="$TMPROOT/one-writer"; go_bare "$d"; mkdir -p "$d/scripts"
"$w/scripts/bootstrap.sh" "$d" --apply --yes --skills none --with approval-gate,research-ref >/dev/null 2>&1
log="$(cat "$TMPROOT/install.log")"
assert_contains "core files go through install.sh" "$log" "--no-agent-hooks"
assert_contains "add-on files go through install.sh --copy" "$log" "--copy"
assert_contains "the guard copy names its destination" "$log" "repo/guard/git-approval-guard.sh"
[ -x "$d/repo/guard/research-ref.sh" ] && ok || bad "add-on copy is executable"
[ -x "$d/repo/guard/adapters/claude/research-ref.sh" ] && ok || bad "add-on adapter copy is executable"
assert_eq "setuplib holds no file-copy code" "" "$(grep -rlE 'copyFile|cpSync|filecmp' "$here/../lib/setuplib" || true)"
}
par onewriter g_onewriter

g_removed() {
use_tool removed
r="$TMPROOT/removed"; go_bare "$r"
apply "$r" >/dev/null
rm "$tool/repo/guard/research-latest-main.md"
json="$("$VR" "$r" 2>/dev/null)"
assert_eq "source file deleted upstream is reported" "removed-upstream" "$(drift_of "$json" .ai/rules/research-latest-main.md)"
assert_eq "removed-upstream warns, never fails" "warn" "$(status_of "$json" drift)"
rm "$r/.ai/rules/research-latest-main.md"
apply "$r" >/dev/null
assert_eq "re-apply prunes entries whose file is gone" "false" "$(jq -r '.files | has(".ai/rules/research-latest-main.md")' "$r/.ai/guardrails.json")"
}
par removed g_removed

g_norecord() {
use_tool norecord
git -C "$tool" add -- . && git -C "$tool" commit -qm baseline >/dev/null 2>&1
s="$TMPROOT/no-record"; go_bare "$s"
"$tool/repo/setup-repo/scripts/install.sh" "$s" --no-githooks >/dev/null 2>&1
printf 'stale upstream change\n' >> "$rules/clean-code.md"
printf 'stale upstream change\n' >> "$rules/ban-comments.md"
git -C "$tool" add -- . && git -C "$tool" commit -qm upstream
printf 'my local edit\n' >> "$s/.ai/rules/ban-comments.md"
plan="$("$BS" "$s" --plan --skills none 2>/dev/null)"
assert_contains "no record: pristine old copy is named" "$(jq -r '.steps[] | select(.path == ".ai/rules/clean-code.md") | .reason' <<<"$plan")" "earlier upstream version"
assert_contains "no record: local edit stays a plain differs" "$(jq -r '.steps[] | select(.path == ".ai/rules/ban-comments.md") | .reason' <<<"$plan")" "exists and differs"
apply "$s" --upgrade >/dev/null
assert_eq "upgrade replaces the pristine old copy" "$(tail -1 "$rules/clean-code.md")" "$(tail -1 "$s/.ai/rules/clean-code.md")"
assert_eq "upgrade records the replaced stale copy" "true" "$(jq -r '.files | has(".ai/rules/clean-code.md")' "$s/.ai/guardrails.json")"
assert_eq "upgrade keeps the local edit" "my local edit" "$(tail -1 "$s/.ai/rules/ban-comments.md")"
}
par norecord g_norecord

finish
