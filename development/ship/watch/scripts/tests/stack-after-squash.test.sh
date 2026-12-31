#!/usr/bin/env bash
set -euo pipefail
. "$(dirname "$0")/forge-helpers.sh"
tool="$scripts/stack-after-squash.sh"

mk_stack() {
  local dir=$1
  git init -q --bare -b main "$dir/origin.git"
  git init -q -b main "$dir/work"
  cd "$dir/work"
  git remote add origin "$dir/origin.git"
  commit_file base.txt base
  git push -q origin main
  git checkout -q -b parent
  commit_file shared.txt parent
  commit_file gone.txt parent
  git push -q origin parent
  git --git-dir="$dir/origin.git" update-ref refs/merge-requests/7/head "$(git rev-parse parent)"
  git checkout -q -b child
  commit_file shared.txt child
  git rm -q gone.txt
  git commit -q -m "drop gone"
  commit_file child.txt child
}

commit_file() {
  printf '%s\n' "$2" >"$1"
  git add -- "$1"
  git commit -q -m "$1 $2"
}

squash_parent_into_main() {
  local dir=$1
  git clone -q "$dir/origin.git" "$dir/other"
  git -C "$dir/other" merge -q --squash origin/parent >/dev/null
  git -C "$dir/other" commit -q -m "squash parent"
  [ -z "${2:-}" ] || {
    printf '%s\n' "$2" >"$dir/other/other.txt"
    git -C "$dir/other" add other.txt
    git -C "$dir/other" commit -q -m "other change"
  }
  git -C "$dir/other" push -q origin main
}

a="$tmp/a"
mkdir -p "$a"
(mk_stack "$a" && squash_parent_into_main "$a")
cd "$a/work"
git checkout -q child
pre_tree=$(git rev-parse 'HEAD^{tree}')
run "$tool" --parent-ref refs/merge-requests/7/head
check "squashed parent exit" 0 "$rc"
jcheck "squashed parent keeps the child side" .mode '"keep-child"'
jcheck "child deletion re-applied" .redeleted '["gone.txt"]'
jcheck "only child files" '.files | sort' '["child.txt","gone.txt","shared.txt"]'
jcheck "no extra files" .extra '[]'
check "tree equals the child tree" "$pre_tree" "$(git rev-parse 'HEAD^{tree}')"
check "history keeps the child commits" 1 "$(git rev-list --merges --count HEAD)"

b="$tmp/b"
mkdir -p "$b"
(mk_stack "$b" && squash_parent_into_main "$b" other)
cd "$b/work"
git checkout -q child
run "$tool" --parent-ref refs/merge-requests/7/head
check "other changes exit" 0 "$rc"
jcheck "other changes keep both sides" .mode '"keep-both"'
jcheck "other change reaches the child" '.files | index("other.txt")' null
check "other change present on disk" other "$(cat other.txt)"

d="$tmp/d"
mkdir -p "$d"
git init -q --bare -b main "$d/origin.git"
git init -q -b main "$d/work"
cd "$d/work"
git remote add origin "$d/origin.git"
commit_file base.txt base
git push -q origin main
git checkout -q -b parent
printf 'a\nb\nc\n' >lint.txt
git add lint.txt
git commit -q -m "parent P1"
git push -q origin parent
git checkout -q -b child
printf 'a\nb\nchild\n' >lint.txt
git commit -q -am "child edits c"
commit_file child.txt child
git checkout -q parent
printf 'fixed\nb\nc\n' >lint.txt
git commit -q -am "parent P2"
git push -q origin parent
git --git-dir="$d/origin.git" update-ref refs/merge-requests/7/head "$(git rev-parse parent)"
squash_parent_into_main "$d"
git checkout -q child
run "$tool" --parent-ref refs/merge-requests/7/head
check "later parent fix exit" 0 "$rc"
jcheck "later parent fix lists no conflicts" .conflicts '[]'
check "later parent fix taken from the default" fixed "$(sed -n 1p lint.txt)"
check "child own change kept" child "$(sed -n 3p lint.txt)"
check "child file kept" child "$(cat child.txt)"

e="$tmp/e"
mkdir -p "$e"
git init -q --bare -b main "$e/origin.git"
git init -q -b main "$e/work"
cd "$e/work"
git remote add origin "$e/origin.git"
commit_file base.txt base
git push -q origin main
git checkout -q -b parent
printf 'a\nb\nc\n' >lint.txt
git add lint.txt
git commit -q -m "parent P1"
git push -q origin parent
git checkout -q -b child
printf 'child\nb\nc\n' >lint.txt
git commit -q -am "child edits a"
git checkout -q parent
printf 'fixed\nb\nc\n' >lint.txt
git commit -q -am "parent P2"
git push -q origin parent
git --git-dir="$e/origin.git" update-ref refs/merge-requests/7/head "$(git rev-parse parent)"
squash_parent_into_main "$e"
git checkout -q child
run "$tool" --parent-ref refs/merge-requests/7/head
check "overlap exit" 1 "$rc"
jcheck "overlap lists the file" .conflicts '["lint.txt"]'
git merge --abort

c="$tmp/c"
mkdir -p "$c"
(mk_stack "$c" && squash_parent_into_main "$c")
git clone -q "$c/origin.git" "$c/edit"
git -C "$c/edit" config user.name tester
printf 'main moved\n' >"$c/edit/shared.txt"
git -C "$c/edit" commit -q -am "main edits shared"
git -C "$c/edit" push -q origin main
cd "$c/work"
git checkout -q child
run "$tool" --parent-ref refs/merge-requests/7/head
check "conflict exit" 1 "$rc"
jcheck "conflict mode" .mode '"keep-both"'
jcheck "conflict lists the file" .conflicts '["shared.txt"]'
git merge --abort

cd "$c/work"
printf 'dirty\n' >>child.txt
run "$tool" --parent-ref refs/merge-requests/7/head
check "dirty tree exit" 2 "$rc"
git checkout -q -- child.txt
run "$tool" --parent-ref refs/merge-requests/99/head
check "missing parent ref exit" 3 "$rc"
run "$tool"
check "no args exit" 2 "$rc"
run "$tool" --help
check "help exit" 0 "$rc"

finish
