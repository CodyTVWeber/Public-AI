#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/../repo/test-lib.sh"
new_tmp

tool="$here/check-slash-only.sh"
root="$TMPROOT/repo"

write_skill() {
  mkdir -p "$root/skills/$1"
  printf '%s\n' '---' "name: $1" $2 '---' "$3" > "$root/skills/$1/SKILL.md"
}

write_pack() {
  rm -rf "$root"
  mkdir -p "$root/repo/setup-repo/assets"
  printf '{"slashOnly": ["%s"]}\n' "$1" > "$root/repo/setup-repo/assets/skills-manifest.json"
}

write_pack alpha
write_skill alpha 'disable-model-invocation: true' '# Alpha'
write_skill beta '' '# Beta'
"$tool" --root "$root" >/dev/null 2>&1; assert_rc "equal sets" 0 $?

write_skill alpha '' '# Alpha'
"$tool" --root "$root" >/dev/null 2>&1; assert_rc "listed skill missing the key" 1 $?

write_pack ""
write_skill alpha 'disable-model-invocation: true' '# Alpha'
"$tool" --root "$root" >/dev/null 2>&1; assert_rc "unlisted skill with the key" 1 $?

write_pack alpha
write_skill alpha 'disable-model-invocation: true' '# Alpha'
write_skill beta '' '[a](../alpha/SKILL.md)'
"$tool" --root "$root" >/dev/null 2>&1; assert_rc "model-invocable skill links a slash-only skill" 1 $?

write_pack ghost
write_skill alpha '' '# Alpha'
"$tool" --root "$root" >/dev/null 2>&1; assert_rc "listed name is no skill" 1 $?

finish
