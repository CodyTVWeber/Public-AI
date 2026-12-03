#!/usr/bin/env bash
set -uo pipefail
S="$(cd "$(dirname "$0")/.." && pwd)/triage-comments.sh"
pass=0
fail=0
eq() { if [[ "$2" == "$3" ]]; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "FAIL: $1: want [$3] got [$2]" >&2; fi; }

thread() { jq -nc --arg id "$1" --arg f "$2" --argjson l "$3" --arg b "$4" '{id: $id, author: "rev", file: (if $f == "" then null else $f end), line: $l, body: $b}'; }
classes() { jq -c '[.threads[].class]'; }
triage() { jq -sc '{threads: {human_unresolved: ., bot_count: 0}, next: "reply_threads"}' | "$S" -; }
one() { thread t1 "${2:-src/a.txt}" "${3:-4}" "$1" | triage | classes; }

eq "typo is simple" "$(one 'typo: recieve')" '["simple"]'
eq "nit is simple" "$(one 'nit: rename this variable')" '["simple"]'
eq "lint style is simple" "$(one 'Please fix the indentation and trailing whitespace')" '["simple"]'
eq "dead code is simple" "$(one 'unused import, remove it')" '["simple"]'
eq "null check spelled out is simple" "$(one 'add a null check before calling this')" '["simple"]'
eq "named test is simple" "$(one 'add a test for the empty list')" '["simple"]'
eq "doc wording is simple" "$(one 'docs wording: say "retries" not "tries"')" '["simple"]'

eq "question mark is hard" "$(one 'nit: is this needed?')" '["hard"]'
eq "why is hard" "$(one 'Why did you pick this approach')" '["hard"]'
eq "should we is hard" "$(one 'typo aside, should we cache this')" '["hard"]'
eq "design is hard" "$(one 'this design couples the layers')" '["hard"]'
eq "security is hard" "$(one 'nit: security risk in this token handling')" '["hard"]'
eq "behavior change is hard" "$(one 'this changes behavior for old clients')" '["hard"]'
eq "scope is hard" "$(one 'out of scope, split into a follow-up')" '["hard"]'
eq "stack mention is hard" "$(one 'nit: this belongs in the parent MR')" '["hard"]'
eq "disagreement is hard" "$(one 'I disagree with this naming')" '["hard"]'
eq "no signal is hard" "$(one 'looks off to me')" '["hard"]'
eq "no file is hard" "$(one 'typo in the title' '' null)" '["hard"]'
eq "no line is hard" "$(one 'typo in the title' src/a.txt null)" '["hard"]'
eq "long ask is hard" "$(one "nit: $(printf 'x%.0s' $(seq 1 200))")" '["hard"]'
eq "case is ignored" "$(one 'TYPO here')" '["simple"]'

two="$( { thread a src/a.txt 4 'nit: rename this'; thread b src/a.txt 4 'typo here'; } | triage | classes)"
eq "competing asks on one line are hard" "$two" '["hard","hard"]'
mixed="$( { thread a src/a.txt 4 'nit: rename this'; thread b src/b.txt 4 'typo here'; thread c src/b.txt 9 'why this?'; } | triage)"
eq "mixed classes" "$(jq -c '[.threads[].class]' <<<"$mixed")" '["simple","simple","hard"]'
eq "counts" "$(jq -c '[.simple, .hard]' <<<"$mixed")" '[2,1]'
eq "hard carries a reason" "$(jq -r '.threads[2].why' <<<"$mixed")" 'question or design, behavior, scope wording'
eq "simple has no reason" "$(jq -c '.threads[0].why' <<<"$mixed")" null
eq "no threads" "$(printf '%s' '{"threads":{"human_unresolved":[],"bot_count":0}}' | "$S" - | jq -c '[.simple, .hard, .threads]')" '[0,0,[]]'
eq "fields kept" "$(one 'nit: x' | jq -c . >/dev/null; thread t1 src/a.txt 4 'nit: x' | triage | jq -c '.threads[0] | [.id, .author, .file, .line]')" '["t1","rev","src/a.txt",4]'

"$S" --help >/dev/null 2>&1
eq "help rc" "$?" 0
"$S" bogus >/dev/null 2>&1
eq "bad arg rc" "$?" 2

(cd / && "$S" 7 >/dev/null 2>&1)
eq "mr-state failure exit passes through" "$?" 3

echo "triage-comments.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
