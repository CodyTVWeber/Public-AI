#!/usr/bin/env bash
set -uo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
. "$here/lib.sh"
new_tmp

tool="$here/../lint/check-skill-catalog.sh"
root="$TMPROOT/repo"

write_pack() {
  mkdir -p "$root/skills/repo/setup-repo/assets" "$root/skills/alpha" "$root/skills/beta"
  printf '%s\n' '---' 'name: alpha' '---' '# Alpha' > "$root/skills/alpha/SKILL.md"
  printf '%s\n' '# Beta' > "$root/skills/beta/SKILL.md"
  cat > "$root/skills/repo/setup-repo/assets/skills-manifest.json" <<'EOF'
{
  "core": ["alpha"],
  "support": [],
  "aliases": [],
  "design": ["beta"],
  "experimental": [],
  "other": []
}
EOF
  cat > "$root/skills/CATALOG.md" <<'EOF'
# Catalog

| Skill | Class | Does |
| --- | --- | --- |
| `alpha` | core | One job |
| `beta` | design | Other job |
EOF
}

write_pack
out="$("$tool" --root "$root" 2>&1)"; assert_rc "matching pack passes" 0 $?
assert_eq "matching pack is quiet" "" "$out"

printf '%s\n' '| `alpha` | core | One job |' > "$root/skills/CATALOG.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "dropped name fails" 1 $?
assert_contains "names the dropped skill" "$out" "beta"

write_pack
jq '.design = ["beta", "beta"]' "$root/skills/repo/setup-repo/assets/skills-manifest.json" > "$TMPROOT/manifest.json"
mv "$TMPROOT/manifest.json" "$root/skills/repo/setup-repo/assets/skills-manifest.json"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "duplicate manifest name fails" 1 $?
assert_contains "names the duplicate" "$out" "duplicate manifest: beta"

write_pack
mkdir -p "$root/skills/gamma"
printf '%s\n' '# Gamma' > "$root/skills/gamma/gamma.md"
ln -s gamma.md "$root/skills/gamma/SKILL.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "unlisted symlink skill fails" 1 $?
assert_contains "names the symlink skill" "$out" "gamma"
jq '.other = ["gamma"]' "$root/skills/repo/setup-repo/assets/skills-manifest.json" > "$TMPROOT/manifest.json"
mv "$TMPROOT/manifest.json" "$root/skills/repo/setup-repo/assets/skills-manifest.json"
printf '\n| `gamma` | other | Linked |\n' >> "$root/skills/CATALOG.md"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "listed symlink skill passes" 0 $?

with_bundle() {
  jq --argjson b "$1" '.bundles = {kit: $b}' "$root/skills/repo/setup-repo/assets/skills-manifest.json" > "$TMPROOT/manifest.json"
  mv "$TMPROOT/manifest.json" "$root/skills/repo/setup-repo/assets/skills-manifest.json"
}
rm -rf "$root"; write_pack
mkdir -p "$root/rules/talk"; printf '# r\n' > "$root/rules/talk/one.md"
with_bundle '{"skills": ["alpha"], "rules": ["talk/one.md"], "hooks": []}'
out="$("$tool" --root "$root" 2>&1)"; assert_rc "valid bundle passes" 0 $?
with_bundle '{"skills": ["alpha", "nope"], "rules": ["talk/gone.md"]}'
out="$("$tool" --root "$root" 2>&1)"; assert_rc "bad bundle fails" 1 $?
assert_contains "names the unknown bundle skill" "$out" "bundle kit names an unknown skill: nope"
assert_contains "names the missing bundle rule" "$out" "bundle kit names a missing rule: talk/gone.md"
jq '.bundles = {alpha: {skills: []}}' "$root/skills/repo/setup-repo/assets/skills-manifest.json" > "$TMPROOT/manifest.json"
mv "$TMPROOT/manifest.json" "$root/skills/repo/setup-repo/assets/skills-manifest.json"
out="$("$tool" --root "$root" 2>&1)"; assert_rc "bundle named like a skill fails" 1 $?
assert_contains "names the clash" "$out" "bundle shares a skill name: alpha"

"$tool" --help >/dev/null; assert_rc "help exits 0" 0 $?
"$tool" --root >/dev/null 2>&1; assert_rc "missing root is usage" 2 $?

finish
