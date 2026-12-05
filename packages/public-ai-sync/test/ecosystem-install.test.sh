#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../../../repo/test-lib.sh"
repo_root="$(cd "$here/../../.." && pwd)"
fixture="$repo_root/test-consumer/ai-source"
launcher="$repo_root/packages/public-ai-sync/bin/install-public-ai.sh"
bootstrap="$repo_root/repo/setup-repo/scripts/bootstrap.sh"
consumer_test="$here/public-ai-sync-consumer.test.sh"
sample_fixture="$(cat "$fixture/rules/sample.md")"
rules_marker='ecosystem-install-rules-marker'
new_tmp
export PUBLIC_AI_DIR="$repo_root"
export PUBLIC_AI_SYNC_SOURCE="$fixture"
MAVEN_LOCAL="$TMPROOT/m2"
PY_VENV="$TMPROOT/py-venv"
GEM_HOME="$TMPROOT/gem-home"
DOTNET_ROOT="$TMPROOT/dotnet-tools"
CARGO_HOME="$TMPROOT/cargo-home"
GOPATH="$TMPROOT/gopath"
export GEM_HOME GEM_SPEC_CACHE="$TMPROOT/gem-spec" PATH="$GEM_HOME/bin:$DOTNET_ROOT:$CARGO_HOME/bin:$GOPATH/bin:$PATH"
mkdir -p "$MAVEN_LOCAL"

require_cli() {
  local name="$1"
  command -v "$name" >/dev/null 2>&1 && return 0
  printf 'public-ai-install: missing %s\n' "$name" >&2
  return 1
}

door_fail() {
  bad "$1"
  return 1
}

scratch_repo() {
  local dir="$1"
  new_repo "$dir"
  git -C "$dir" commit -q --allow-empty -m init
}

assert_happy_sync() {
  local repo="$1" label="$2"
  assert_eq "$label sample.md" "$sample_fixture" "$(cat "$repo/.public-ai/rules/sample.md")"
  [ -f "$repo/.public-ai/skills/demo/SKILL.md" ] && ok || bad "$label skills missing"
  [ -L "$repo/rules" ] && ok || bad "$label rules not a link"
  [ -L "$repo/skills" ] && ok || bad "$label skills not a link"
  assert_eq "$label rules link" ".public-ai/rules" "$(readlink "$repo/rules")"
  assert_eq "$label skills link" ".public-ai/skills" "$(readlink "$repo/skills")"
}

assert_critical_sync() {
  local repo="$1" label="$2" before="$3"
  assert_eq "$label rules preserved" "$before" "$(cat "$repo/rules/kept.md")"
  [ -L "$repo/skills" ] && ok || bad "$label skills not a link"
  git -C "$repo" check-ignore -q .public-ai && ok || bad "$label .public-ai not ignored"
  git -C "$repo" check-ignore -q skills && ok || bad "$label skills not ignored"
}

with_door_env() {
  PUBLIC_AI_DIR="$repo_root" PUBLIC_AI_SYNC_SOURCE="$fixture" "$@"
}

run_bash_door() {
  local repo="$1"
  require_cli node || return 1
  [ -x "$launcher" ] || { door_fail "bash launcher missing"; return 1; }
  with_door_env bash "$launcher" "$repo" >/dev/null 2>&1
}

run_python_door() {
  local repo="$1" pkg="$repo_root/packages/public-ai-python"
  require_cli python3 || return 1
  [ -f "$pkg/pyproject.toml" ] || [ -f "$pkg/setup.py" ] || { door_fail "python package missing"; return 1; }
  rm -rf "$PY_VENV"
  python3 -m venv "$PY_VENV" >/dev/null 2>&1 || { door_fail "python venv failed"; return 1; }
  with_door_env "$PY_VENV/bin/pip" install -q -e "$pkg" >/dev/null 2>&1 \
    || { door_fail "python install failed"; return 1; }
  with_door_env "$PY_VENV/bin/public-ai-install" "$repo" >/dev/null 2>&1
}

run_composer_door() {
  local repo="$1" bin="$repo_root/packages/public-ai-composer/bin/public-ai-install"
  [ -x "$bin" ] || { door_fail "composer bin missing"; return 1; }
  with_door_env bash "$bin" "$repo" >/dev/null 2>&1 || { door_fail "composer bin failed"; return 1; }
}

maven_pom() {
  printf '%s\n' "$repo_root/packages/public-ai-maven/pom.xml"
}

maven_coords() {
  local pom="$1" g a v
  g="$(sed -n 's:.*<groupId>\([^<]*\)</groupId>.*:\1:p' "$pom" | head -1)"
  a="$(sed -n 's:.*<artifactId>\([^<]*\)</artifactId>.*:\1:p' "$pom" | sed -n '2p')"
  v="$(sed -n 's:.*<version>\([^<]*\)</version>.*:\1:p' "$pom" | head -1)"
  printf '%s:%s:%s\n' "$g" "$a" "$v"
}

run_maven_door() {
  local repo="$1" pom
  pom="$(maven_pom)"
  require_cli mvn || return 1
  [ -f "$pom" ] || { door_fail "maven package missing"; return 1; }
  with_door_env mvn -q -f "$pom" -Dmaven.repo.local="$MAVEN_LOCAL" install >/dev/null 2>&1 \
    || { door_fail "maven install failed"; return 1; }
  with_door_env mvn -q -f "$pom" -Dmaven.repo.local="$MAVEN_LOCAL" \
    -DpublicAiConsumerDir="$repo" exec:exec >/dev/null 2>&1 || { door_fail "maven exec failed"; return 1; }
}

gradle_coords_block() {
  local pom="$1" coords
  coords="$(maven_coords "$pom")"
  printf "repositories { mavenLocal() }\n"
  printf "configurations { publicAi }\n"
  printf "dependencies { publicAi '%s' }\n" "$coords"
  printf "task installPublicAi {\n"
  printf "  dependsOn configurations.publicAi\n"
  printf "  doLast {\n"
  printf "    exec { commandLine 'bash', System.getenv('PUBLIC_AI_DIR') + '/packages/public-ai-sync/bin/install-public-ai.sh', projectDir.absolutePath }\n"
  printf "  }\n"
  printf "}\n"
}

run_gradle_door() {
  local repo="$1" pom
  pom="$(maven_pom)"
  require_cli gradle || return 1
  [ -f "$pom" ] || { door_fail "maven package missing for gradle"; return 1; }
  with_door_env mvn -q -f "$pom" -Dmaven.repo.local="$MAVEN_LOCAL" install >/dev/null 2>&1 \
    || { door_fail "maven local install for gradle failed"; return 1; }
  gradle_coords_block "$pom" >"$repo/build.gradle"
  with_door_env gradle -q -p "$repo" installPublicAi >/dev/null 2>&1 \
    || { door_fail "gradle installPublicAi failed"; return 1; }
}

run_go_door() {
  local repo="$1" pkg="$repo_root/packages/public-ai-go"
  require_cli go || return 1
  [ -f "$pkg/go.mod" ] || { door_fail "go package missing"; return 1; }
  with_door_env go run -C "$pkg" . "$repo" >/dev/null 2>&1 || { door_fail "go run failed"; return 1; }
}

run_cargo_door() {
  local repo="$1" pkg="$repo_root/packages/public-ai-cargo"
  require_cli cargo || return 1
  [ -f "$pkg/Cargo.toml" ] || { door_fail "cargo package missing"; return 1; }
  with_door_env cargo run -q --manifest-path "$pkg/Cargo.toml" -- "$repo" >/dev/null 2>&1 \
    || { door_fail "cargo run failed"; return 1; }
}

run_gem_door() {
  local repo="$1" src dir gemfile
  src="$repo_root/packages/public-ai-gem"
  require_cli gem || return 1
  [ -d "$src" ] && [ -f "$src/public-ai-install.gemspec" ] || { door_fail "gem package missing"; return 1; }
  dir="$(mktemp -d "$TMPROOT/gem-pkg.XXXX")"
  cp -a "$src/." "$dir/"
  rm -rf "$GEM_HOME"
  mkdir -p "$GEM_HOME"
  with_door_env bash -c "cd \"$dir\" && gem build -q --silent public-ai-install.gemspec" >/dev/null 2>&1 \
    || { door_fail "gem build failed"; return 1; }
  gemfile="$(find "$dir" -maxdepth 1 -name 'public-ai-install-*.gem' -print -quit)"
  [ -n "$gemfile" ] || { door_fail "gem build missing artifact"; return 1; }
  with_door_env gem install -q --local "$gemfile" >/dev/null 2>&1 || { door_fail "gem install failed"; return 1; }
  with_door_env public-ai-install "$repo" >/dev/null 2>&1 || { door_fail "gem bin failed"; return 1; }
}

dotnet_project() {
  local dir="$repo_root/packages/public-ai-dotnet"
  [ -d "$dir" ] || return 0
  find "$dir" -maxdepth 1 -name '*.csproj' -print -quit
}

run_dotnet_door() {
  local repo="$1" proj
  proj="$(dotnet_project)"
  require_cli dotnet || return 1
  [ -n "$proj" ] || { door_fail "dotnet package missing"; return 1; }
  with_door_env dotnet msbuild "$proj" -t:InstallPublicAi -p:PublicAiConsumerDir="$repo" >/dev/null 2>&1 \
    || { door_fail "dotnet InstallPublicAi failed"; return 1; }
}

test_door_happy() {
  local name="$1" runner="$2" repo
  repo="$TMPROOT/happy-$name"
  scratch_repo "$repo"
  if ! "$runner" "$repo"; then
    bad "$name happy install"
    return 1
  fi
  assert_happy_sync "$repo" "$name"
}

test_door_critical() {
  local name="$1" runner="$2" repo kept
  repo="$TMPROOT/crit-$name"
  scratch_repo "$repo"
  mkdir -p "$repo/rules"
  printf '%s\n' "$rules_marker" >"$repo/rules/kept.md"
  kept="$(cat "$repo/rules/kept.md")"
  if ! "$runner" "$repo"; then
    bad "$name critical install"
    return 1
  fi
  assert_critical_sync "$repo" "$name" "$kept"
}

test_all_doors() {
  test_door_happy bash run_bash_door
  test_door_critical bash run_bash_door
  test_door_happy python run_python_door
  test_door_critical python run_python_door
  test_door_happy php run_composer_door
  test_door_critical php run_composer_door
  test_door_happy maven run_maven_door
  test_door_critical maven run_maven_door
  test_door_happy gradle run_gradle_door
  test_door_critical gradle run_gradle_door
  test_door_happy go run_go_door
  test_door_critical go run_go_door
  test_door_happy rust run_cargo_door
  test_door_critical rust run_cargo_door
  test_door_happy ruby run_gem_door
  test_door_critical ruby run_gem_door
  test_door_happy dotnet run_dotnet_door
  test_door_critical dotnet run_dotnet_door
}

assert_bootstrap_plan() {
  local repo="$TMPROOT/bootstrap-plan" json step
  scratch_repo "$repo"
  json="$(with_door_env "$bootstrap" "$repo" --plan 2>/dev/null)" || { door_fail "bootstrap --plan failed"; return 1; }
  step="$(jq -r '[.steps[] | select((.action == "create" or .action == "merge") and (.path | contains("rules")))] | length' <<<"$json")"
  [ "$step" -gt 0 ] && ok || bad "bootstrap plan missing rules step"
}

assert_no_registry_publish() {
  local base="origin/main" rel path name
  local -a added=()
  mapfile -t added < <(git -C "$repo_root" diff --name-only --diff-filter=A "${base}...HEAD" -- .github/workflows 2>/dev/null || true)
  for rel in "${added[@]}"; do
    [[ -z "$rel" ]] && continue
    path="$repo_root/$rel"
    name="${rel##*/}"
    if grep -qiE 'pypi|packagist|crates\.io|rubygems|nuget\.org|maven.*deploy|publish.*registry' "$path"; then
      bad "registry publish workflow $name"
      return 1
    fi
    if grep -qiE 'registry\.npmjs|npm publish' "$path" && [[ "$name" != public-ai-sync-bump.yml ]]; then
      bad "registry publish workflow $name"
      return 1
    fi
  done
  ok
}

run_consumer_test() {
  local rc=0
  require_cli npm || return 1
  bash "$consumer_test" >/dev/null 2>&1 || rc=$?
  assert_rc "public-ai-sync consumer" 0 "$rc"
}

test_all_doors
assert_bootstrap_plan
run_consumer_test
assert_no_registry_publish
finish