#!/usr/bin/env bash
set -uo pipefail
S="$(cd "$(dirname "$0")/.." && pwd)/regression-gate.sh"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
export NODE_COMPILE_CACHE="${NODE_COMPILE_CACHE:-/tmp/public-ai-node-compile-cache}"
export GIT_CONFIG_NOSYSTEM=1
export GIT_CONFIG_GLOBAL=/dev/null
export GIT_OPTIONAL_LOCKS=0
pass=0
fail=0
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/eq.sh"

newrepo() {
  local d="$tmp/$1" seed="$tmp/.seed"
  if [ ! -d "$seed/.git" ]; then
    mkdir -p "$seed"
    git -C "$seed" init -q -b main
    git -C "$seed" config user.email tester
    git -C "$seed" config user.name Tester
    git -C "$seed" config commit.gpgsign false
    git -C "$seed" config core.fsync none
    git -C "$seed" config gc.auto 0
  fi
  cp -a "$seed" "$d"
  echo "$d"
}
commit() { git -C "$1" add -A && git -C "$1" commit -qm "${2:-change}"; }
disc() { "$S" "$1" --discover-only 2>/dev/null; }

r="$(newrepo docs)"
printf '# Rules\nSystem regression: `make slow`\nPIR end gate: `bash gate.sh`\n' >"$r/AGENTS.md"
printf 'echo gate-ran\n' >"$r/gate.sh"
printf 'regression:\n\ttrue\n' >"$r/Makefile"
commit "$r"
out="$("$S" "$r" 2>/dev/null)"
eq "docs win over make" "$(jq -r .command <<<"$out")" "make slow"
eq "docs source" "$(jq -r .source <<<"$out")" "AGENTS.md"
eq "docs pick make slow, not defined" "$(jq -r .status <<<"$out")" failed

r="$(newrepo docsok)"
printf 'The PIR end gate is `bash gate.sh` before merge.\n' >"$r/AGENTS.md"
printf 'echo gate-ran\n' >"$r/gate.sh"
commit "$r"
out="$("$S" "$r" 2>/dev/null)"
rc=$?
eq "pass rc" "$rc" 0
eq "pass status" "$(jq -r .status <<<"$out")" passed
eq "pass command" "$(jq -r .command <<<"$out")" "bash gate.sh"
eq "pass tail" "$(jq -r .log_tail <<<"$out")" "gate-ran"

r="$(newrepo notacmd)"
printf 'System regression: see `docs/rules/testing.md` for details\n' >"$r/AGENTS.md"
commit "$r"
eq "non-command span ignored" "$(disc "$r" | jq -c .command)" null

r="$(newrepo testingdoc)"
mkdir -p "$r/docs/rules"
printf 'Regression gate: `make verify`\n' >"$r/docs/rules/testing.md"
commit "$r"
eq "testing.md source" "$(disc "$r" | jq -r .source)" "docs/rules/testing.md"

r="$(newrepo pkg)"
printf '{"scripts":{"lint":"x","test":"y","typecheck":"z","test:system:regression":"w"}}\n' >"$r/package.json"
commit "$r"
eq "explicit script beats chain" "$(disc "$r" | jq -r .command)" "npm run test:system:regression"
printf '{"scripts":{"lint":"x","test":"y","typecheck":"z"}}\n' >"$r/package.json"
eq "chain order lint typecheck test" "$(disc "$r" | jq -r .command)" "npm run lint && npm run typecheck && npm run test"
printf '{"scripts":{"test":"echo \\"Error: no test specified\\" && exit 1"}}\n' >"$r/package.json"
eq "placeholder test ignored" "$(disc "$r" | jq -c .command)" null
printf '{"scripts":{"test":"y"}}\n' >"$r/package.json"
: >"$r/pnpm-lock.yaml"
eq "pnpm runner" "$(disc "$r" | jq -r .command)" "pnpm run test"
rm "$r/pnpm-lock.yaml"
: >"$r/yarn.lock"
eq "yarn runner" "$(disc "$r" | jq -r .command)" "yarn test"

r="$(newrepo make)"
printf 'lint:\n\ttrue\ntest:\n\ttrue\n' >"$r/Makefile"
commit "$r"
eq "make chain" "$(disc "$r" | jq -r .command)" "make lint && make test"
printf 'check:\n\ttrue\n' >"$r/Makefile"
eq "make check" "$(disc "$r" | jq -r .command)" "make check"
printf 'regression:\n\ttrue\ntest:\n\ttrue\n' >"$r/Makefile"
eq "make regression" "$(disc "$r" | jq -r .command)" "make regression"

r="$(newrepo pom)"
printf '<project/>\n' >"$r/pom.xml"
eq "pom" "$(disc "$r" | jq -r .command)" "mvn -B verify"

r="$(newrepo py)"
printf '[tool.ruff]\nline-length = 100\n[tool.mypy]\nstrict = true\n[tool.pytest.ini_options]\naddopts = "-q"\n' >"$r/pyproject.toml"
eq "python chain" "$(disc "$r" | jq -r .command)" "ruff check . && mypy . && pytest"

r="$(newrepo prec)"
printf '{"scripts":{"test":"y"}}\n' >"$r/package.json"
printf 'test:\n\ttrue\n' >"$r/Makefile"
printf '<project/>\n' >"$r/pom.xml"
eq "package.json first among chains" "$(disc "$r" | jq -r .source)" "package.json"

r="$(newrepo none)"
echo hi >"$r/README"
commit "$r"
out="$("$S" "$r" 2>/dev/null)"
rc=$?
eq "skipped rc" "$rc" 0
eq "skipped status" "$(jq -r .status <<<"$out")" skipped
eq "skipped command null" "$(jq -c .command <<<"$out")" null

r="$(newrepo fail)"
printf 'test:\n\t@i=1; while [ $$i -le 60 ]; do echo line$$i; i=$$((i+1)); done; echo "FAIL: boom"; exit 1\n' >"$r/Makefile"
commit "$r"
out="$("$S" "$r" 2>/dev/null)"
rc=$?
eq "fail rc" "$rc" 1
eq "fail status" "$(jq -r .status <<<"$out")" failed
eq "tail is 40 lines" "$(jq -r .log_tail <<<"$out" | wc -l | tr -d ' ')" 40
eq "tail keeps failure line" "$(jq -r .log_tail <<<"$out" | grep -c 'FAIL: boom')" 1
eq "tail drops early lines" "$(jq -r .log_tail <<<"$out" | grep -c '^line1$')" 0
eq "no base fields without --base" "$(jq -c 'has("pre_existing")' <<<"$out")" false

echo dirt >"$r/untracked.txt"
"$S" "$r" >/dev/null 2>&1
eq "dirty tree rc" "$?" 3
rm "$r/untracked.txt"
echo more >>"$r/Makefile"
"$S" "$r" >/dev/null 2>&1
eq "modified tree rc" "$?" 3
git -C "$r" checkout -q -- Makefile

r="$(newrepo base)"
printf 'PIR end gate: `bash gate.sh`\n' >"$r/AGENTS.md"
printf 'echo "FAIL: test_a (12ms)"\nexit 1\n' >"$r/gate.sh"
commit "$r" base
git -C "$r" checkout -q -b feat
out="$("$S" "$r" --base main 2>/dev/null)"
rc=$?
eq "same failure rc" "$rc" 1
eq "same failure pre_existing" "$(jq -c .pre_existing <<<"$out")" true
eq "same failure new count" "$(jq -c .new_failures <<<"$out")" 0
eq "base status" "$(jq -r .base_status <<<"$out")" failed
printf 'echo "FAIL: test_a (30ms)"\necho "FAIL: test_b"\nexit 1\n' >"$r/gate.sh"
commit "$r" feat
out="$("$S" "$r" --base main 2>/dev/null)"
eq "new failure pre_existing false" "$(jq -c .pre_existing <<<"$out")" false
eq "new failure count" "$(jq -c .new_failures <<<"$out")" 1
eq "test_a labelled" "$(jq -r '.failures[] | select(.line | startswith("FAIL: test_a")) | .pre_existing' <<<"$out")" true
eq "test_b labelled" "$(jq -r '.failures[] | select(.line == "FAIL: test_b") | .pre_existing' <<<"$out")" false
eq "branch untouched" "$(git -C "$r" rev-parse --abbrev-ref HEAD)" feat
eq "tree still clean" "$(git -C "$r" status --porcelain)" ""

printf 'echo ok\n' >"$r/gate.sh"
commit "$r" fixed
out="$("$S" "$r" --base main 2>/dev/null)"
eq "passing head ignores base" "$(jq -r .status <<<"$out")" passed
"$S" "$r" --base no-such-ref >/dev/null 2>&1
eq "passing head with bad base rc" "$?" 0
printf 'echo "FAIL: x"\nexit 1\n' >"$r/gate.sh"
commit "$r" broke
"$S" "$r" --base no-such-ref >/dev/null 2>&1
eq "bad base ref rc" "$?" 2

"$S" "$tmp/does-not-exist" >/dev/null 2>&1
eq "missing dir rc" "$?" 2
"$S" >/dev/null 2>&1
eq "no args rc" "$?" 2
mkdir "$tmp/plain"
printf 'PIR end gate: `bash gate.sh`\n' >"$tmp/plain/AGENTS.md"
"$S" "$tmp/plain" >/dev/null 2>&1
eq "not a git repo rc" "$?" 3

bin="$tmp/bin"
fake="$tmp/fake"
mkdir -p "$bin" "$fake"
cat >"$bin/fake-tool" <<'TOOL'
#!/usr/bin/env bash
name="$(basename "$0")"
echo "$*" >>"$FAKE/$name.calls"
case "$*" in *"run lint"*) echo lint-ran; exit 0 ;; esac
mode=full
case "$*" in *-Dtest=*|*" -- "*|*"::"*) mode=narrow ;; esac
cat "$FAKE/$name.$mode.out"
exit "$(cat "$FAKE/$name.$mode.rc")"
TOOL
chmod +x "$bin/fake-tool"
for t in mvn npm pytest; do ln -s fake-tool "$bin/$t"; done

gate() { PATH="$bin:$PATH" FAKE="$fake" "$S" "$@" 2>"$tmp/stderr"; }
fake_set() { printf '%s\n' "$3" >"$fake/$1.$2.out"; echo "$4" >"$fake/$1.$2.rc"; }
fake_calls() { cat "$fake/$1.calls" 2>/dev/null; }
fake_reset() { rm -f "$fake"/*.calls; }
state_of() { echo "$1/.git/regression-gate-failed.json"; }
json_at() { jq -c "$2" <<<"$1"; }
has_state() { [[ -f "$(state_of "$1")" ]] && echo yes || echo no; }
narrow_ratio() { echo "$(fake_calls "$1" | grep -c -- '-Dtest=')/$(fake_calls "$1" | wc -l | tr -d ' ')"; }

mvn_failure_log() {
  printf '%s\n' \
    '[INFO] Running com.example.FooTest' \
    '[ERROR] Tests run: 2, Failures: 1, Errors: 0, Skipped: 0, Time elapsed: 0.1 s <<< FAILURE! -- in com.example.FooTest' \
    '[ERROR] com.example.FooTest.testA -- Time elapsed: 0.01 s <<< FAILURE!' \
    '[ERROR] Tests run: 1, Failures: 0, Errors: 1, Skipped: 0, Time elapsed: 0.1 s <<< FAILURE! -- in com.example.BarTest' \
    '[ERROR] Failures: ' \
    '[ERROR]   FooTest.testA:12 expected: <1> but was: <2>' \
    '[ERROR] Errors: ' \
    '[ERROR]   BazTest.testC:3 Runtime boom' \
    "[ERROR] Please refer to $1/mod-a/target/surefire-reports for the individual test results."
}

mvn_repo() {
  local d
  d="$(newrepo "$1")"
  printf '<project/>\n' >"$d/pom.xml"
  commit "$d"
  fake_reset
  fake_set mvn full "$(mvn_failure_log "$d")" 1
  fake_set mvn narrow "$(mvn_failure_log "$d")" 1
  echo "$d"
}

all_groups='["com.example.FooTest","com.example.BarTest","BazTest"]'

r="$(mvn_repo mvnfail)"
out="$(gate "$r")"
rc=$?
eq "maven failure rc" "$rc" 1
eq "maven scope full" "$(jq -r .scope <<<"$out")" full
eq "maven groups" "$(json_at "$out" .failed_groups)" "$all_groups"
eq "maven state groups" "$(jq -c .groups "$(state_of "$r")")" "$all_groups"
eq "maven state module" "$(jq -r .module "$(state_of "$r")")" mod-a
eq "maven state command" "$(jq -r .command "$(state_of "$r")")" "mvn -B verify"
eq "maven state sha" "$(jq -r .sha "$(state_of "$r")")" "$(git -C "$r" rev-parse HEAD)"
eq "state leaves tree clean" "$(git -C "$r" status --porcelain)" ""

fake_reset
fake_set mvn narrow "[INFO] ok" 0
out="$(gate "$r" --only-failed)"
rc=$?
eq "only-failed pass rc" "$rc" 0
eq "only-failed pass scope" "$(jq -r .scope <<<"$out")" failed-groups
eq "only-failed pass flags" "$(json_at "$out" '[.status, .full_run_required]')" '["passed",true]'
classes="com.example.FooTest,com.example.BarTest,BazTest"
want="-B verify -Dtest=$classes -Dsurefire.failIfNoSpecifiedTests=false -Dit.test=$classes -Dfailsafe.failIfNoSpecifiedTests=false -pl mod-a"
eq "narrowed maven call" "$(fake_calls mvn)" "$want"
eq "only-failed keeps state" "$(has_state "$r")" yes

fake_set mvn narrow "$(mvn_failure_log "$r")" 1
out="$(gate "$r" --only-failed)"
rc=$?
eq "only-failed fail rc" "$rc" 1
eq "only-failed fail shape" "$(json_at "$out" '[.status, .scope, .full_run_required]')" '["failed","failed-groups",true]'

fake_reset
out="$(gate "$r")"
rc=$?
eq "failed-first stop rc" "$rc" 1
eq "failed-first stop scope" "$(jq -r .scope <<<"$out")" failed-groups
eq "failed-first stop skips full run" "$(narrow_ratio mvn)" 1/1

fake_reset
fake_set mvn narrow "[INFO] ok" 0
fake_set mvn full "[INFO] ok" 0
out="$(gate "$r")"
rc=$?
eq "failed-first continue rc" "$rc" 0
eq "failed-first continue scope" "$(json_at "$out" '[.status, .scope]')" '["passed","full"]'
eq "failed-first continue runs narrowed then full" "$(narrow_ratio mvn)" 1/2
eq "full pass clears state" "$(has_state "$r")" no

fake_set mvn full "$(mvn_failure_log "$r")" 1
out="$(gate "$r")"
eq "no state runs full" "$(jq -r .scope <<<"$out")" full
eq "full failure rewrites state" "$(has_state "$r")" yes

fake_set mvn narrow "[INFO] ok" 0
fake_set mvn full "[ERROR]   QuxTest.testD:9 later failure" 1
out="$(gate "$r")"
eq "continue then full failure" "$(json_at "$out" '[.status, .scope, .failed_groups]')" '["failed","full",["QuxTest"]]'
eq "state follows latest failure" "$(jq -c .groups "$(state_of "$r")")" '["QuxTest"]'

r="$(newrepo nostate)"
printf '<project/>\n' >"$r/pom.xml"
commit "$r"
out="$(gate "$r" --only-failed)"
rc=$?
eq "only-failed without state rc" "$rc" 3
eq "only-failed without state stdout" "$out" ""
eq "only-failed without state message" "$(grep -c 'no saved failed groups' "$tmp/stderr")" 1

r="$(mvn_repo mvnbase)"
git -C "$r" checkout -q -b feat
fake_set mvn narrow '[ERROR] Tests run: 1, Failures: 1 <<< FAILURE! -- in com.example.FooTest' 1
out="$(gate "$r" --base main)"
eq "base rerun is narrowed" "$(narrow_ratio mvn)" 1/2
eq "base compare uses groups" "$(json_at "$out" '[.base_status, .pre_existing, .new_failures]')" '["failed",false,2]'
eq "base group labels" "$(json_at "$out" '[.failures[] | [.line, .pre_existing]]')" '[["com.example.FooTest",true],["com.example.BarTest",false],["BazTest",false]]'
fake_reset
out="$(gate "$r" --base main)"
eq "failed-first base scope" "$(json_at "$out" '[.scope, .base_status]')" '["failed-groups","failed"]'
eq "failed-first base runs narrowed twice" "$(narrow_ratio mvn)" 2/2

r="$(newrepo jsfail)"
printf '{"scripts":{"lint":"x","test":"y"}}\n' >"$r/package.json"
commit "$r"
fake_reset
fake_set npm full "$(printf 'FAIL src/a.test.js (1.2 s)\n FAIL  src/b.test.ts > suite > case\nFAIL: not a runner line')" 1
fake_set npm narrow "ok" 0
out="$(gate "$r")"
eq "js groups" "$(json_at "$out" .failed_groups)" '["src/a.test.js","src/b.test.ts"]'
eq "js state command keeps chain" "$(jq -r .command "$(state_of "$r")")" "npm run lint && npm run test"
fake_reset
out="$(gate "$r" --only-failed)"
eq "js narrowed call skips lint" "$(fake_calls npm)" "test -- src/a.test.js src/b.test.ts"
eq "js narrowed command field" "$(jq -r .command <<<"$out")" "npm test -- src/a.test.js src/b.test.ts"

r="$(newrepo pytestfail)"
printf '[tool.pytest.ini_options]\naddopts = "-q"\n' >"$r/pyproject.toml"
commit "$r"
fake_reset
fake_set pytest full "$(printf 'FAILED tests/test_a.py::test_x - AssertionError: x\nFAILED tests/test_b.py::test_y[a b] - boom')" 1
fake_set pytest narrow "ok" 0
out="$(gate "$r")"
eq "pytest groups" "$(json_at "$out" .failed_groups)" '["tests/test_a.py::test_x","tests/test_b.py::test_y[a b]"]'
fake_reset
out="$(gate "$r" --only-failed)"
eq "pytest narrowed call" "$(fake_calls pytest)" "tests/test_a.py::test_x tests/test_b.py::test_y[a b]"

r="$(newrepo unknown)"
printf 'PIR end gate: `bash gate.sh`\n' >"$r/AGENTS.md"
printf 'echo run >>"%s/unknown.count"\necho "odd failure format"\nexit 1\n' "$tmp" >"$r/gate.sh"
commit "$r"
out="$(gate "$r")"
out="$(gate "$r")"
eq "unknown format no groups" "$(json_at "$out" '[.failed_groups, .scope]')" '[[],"full"]'
eq "unknown format writes no state" "$(has_state "$r")" no
eq "unknown format reruns full" "$(wc -l <"$tmp/unknown.count" | tr -d ' ')" 2

r="$(newrepo notnarrowable)"
printf 'PIR end gate: `bash gate.sh`\n' >"$r/AGENTS.md"
printf 'echo "FAIL src/a.test.js"\nexit 1\n' >"$r/gate.sh"
commit "$r"
out="$(gate "$r")"
eq "unnarrowable command reports groups" "$(json_at "$out" .failed_groups)" '["src/a.test.js"]'
eq "unnarrowable command writes no state" "$(has_state "$r")" no

r="$(newrepo hints)"
printf 'PIR end gate: `bash gate.sh`\n' >"$r/AGENTS.md"
printf '%s\n' 'echo "java.lang.UnsupportedClassVersionError: bad class file version 99.0"' \
  'echo "Unable to load region from any of the providers"' \
  'echo "npm ERR! code E401"' \
  'echo "bash: tool-x: command not found"' \
  'exit 1' >"$r/gate.sh"
commit "$r"
out="$(gate "$r")"
eq "env hint count" "$(jq '.env_hints | length' <<<"$out")" 4
eq "env hint ids" "$(jq -c '[.env_hints[] | split(":")[0]]' <<<"$out")" '["java_version","cloud_region","registry_auth","command_not_found"]'
eq "env hint keeps failed" "$(jq -r .status <<<"$out")" failed
printf 'echo "FAIL: ordinary"\necho "expected 401 Unauthorized from the stub"\nexit 1\n' >"$r/gate.sh"
commit "$r"
out="$(gate "$r")"
eq "no hints on ordinary failure" "$(json_at "$out" '[.env_hints, .failed_groups]')" '[[],[]]'

echo "regression-gate.test: pass=$pass fail=$fail"
[[ $fail -eq 0 ]]
