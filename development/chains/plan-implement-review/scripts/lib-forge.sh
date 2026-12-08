. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd -P)/../../../shared/scripts/die.sh"

need() {
  command -v "$1" >/dev/null 2>&1 || die 3 "missing tool: $1"
}

git_init() {
  need git
  need jq
  git rev-parse --git-dir >/dev/null 2>&1 || die 3 "not a git repository"
}

forge_init() {
  local url p
  if [ -n "${PIR_FORGE_READY:-}" ]; then
    FORGE=${PIR_FORGE_READY%% *} CLI=${PIR_FORGE_READY#* }
    PROJECT=$PIR_PROJECT_READY
    return 0
  fi
  git_init
  url=$(git config --get remote.origin.url || true)
  [ -n "$url" ] || die 3 "no origin remote"
  case "${PIR_FORGE:-}" in
    gitlab | github) FORGE=$PIR_FORGE ;;
    *)
      shopt -s nocasematch
      case $url in
        *github*) FORGE=github ;;
        *gitlab*) FORGE=gitlab ;;
        *) shopt -u nocasematch; die 3 "cannot detect forge from origin url; set PIR_FORGE=gitlab|github" ;;
      esac
      shopt -u nocasematch
      ;;
  esac
  if [ "$FORGE" = gitlab ]; then CLI=glab; else CLI=gh; fi
  case "$url" in
    *://*)
      p=${url#*://}
      p=${p#*@}
      p=${p#*/}
      ;;
    *)
      p=${url#*@}
      p=${p#*:}
      ;;
  esac
  p=${p%/}
  PROJECT=${p%.git}
}

forge_need_cli() {
  need "$CLI"
}

forge_default_branch() {
  local ref b
  if ref=$(git symbolic-ref --quiet --short refs/remotes/origin/HEAD 2>/dev/null); then
    printf '%s\n' "${ref#origin/}"
    return 0
  fi
  for b in main master; do
    if git show-ref --verify --quiet "refs/remotes/origin/$b"; then
      printf '%s\n' "$b"
      return 0
    fi
  done
  if [ "${1:-}" = online ]; then
    b=$(git ls-remote --symref origin HEAD 2>/dev/null | awk '/^ref:/{sub("refs/heads/","",$2);print $2;exit}')
    if [ -n "$b" ]; then
      printf '%s\n' "$b"
      return 0
    fi
  fi
  return 1
}

FORGE_TRANSIENT_RE='connection (reset|refused|timed out)|i/o timeout|timeout|timed out|tls handshake|x509|unexpected EOF|no such host|temporary failure|network is unreachable|broken pipe|HTTP (5[0-9]{2}|429)|Bad Gateway|Service Unavailable|Gateway Time-?out|Too Many Requests|rate limit'

forge_transient() {
  printf '%s' "$1" | grep -Eqi "$FORGE_TRANSIENT_RE"
}

forge_cli() {
  local tool=$1 res out err rc delay tries=0 rs=$'\036'
  local delays=(${PIR_RETRY_SLEEPS:-5 15 45})
  shift
  while true; do
    res=$({ err=$("$tool" "$@" 2>&1 1>&3 3>&-) && rc=0 || rc=$?; printf '%s%s%s%s' "$rs" "$rc" "$rs" "$err"; } 3>&1)
    err=${res##*"$rs"}
    out=${res%"$rs"*}
    rc=${out##*"$rs"}
    out=${out%"$rs"*}
    if [ "$rc" -eq 0 ] || ! forge_transient "$err" || [ "$tries" -ge "${#delays[@]}" ]; then
      printf '%s' "$out"
      [ -z "$err" ] || printf '%s\n' "$err" >&2
      return "$rc"
    fi
    delay=${delays[$tries]}
    tries=$((tries + 1))
    sleep "$delay"
  done
}

forge_list_open() {
  if [ "$FORGE" = gitlab ]; then
    forge_cli glab api --paginate "projects/:id/merge_requests?state=opened&per_page=100" |
      jq -sc 'map(if type == "array" then . else [.] end) | add // [] | map({number: .iid, url: .web_url, branch: .source_branch, title: .title, base: .target_branch})'
  else
    forge_cli gh pr list --state open --limit 1000 --json number,url,headRefName,title,baseRefName |
      jq -c 'map({number: .number, url: .url, branch: .headRefName, title: .title, base: .baseRefName})'
  fi
}

forge_merged_for_branch() {
  if [ "$FORGE" = gitlab ]; then
    forge_cli glab api "projects/:id/merge_requests?state=merged&source_branch=$1&per_page=1" |
      jq -c 'if type == "array" then . else [.] end | .[0] // empty | {number: .iid, sha: .sha, base: .target_branch}'
  else
    forge_cli gh pr list --state merged --head "$1" --limit 1 --json number,headRefOid,baseRefName |
      jq -c '.[0] // empty | {number: .number, sha: .headRefOid, base: .baseRefName}'
  fi
}

forge_number_for_branch() {
  if [ "$FORGE" = gitlab ]; then
    forge_cli glab api --paginate "projects/:id/merge_requests?state=opened&per_page=100" |
      jq -rs --arg b "$1" 'map(if type == "array" then . else [.] end) | add // [] | map(select(.source_branch == $b)) | .[0].iid // empty'
  else
    forge_cli gh pr list --state open --limit 1000 --json number,url,headRefName,title,baseRefName |
      jq -r --arg b "$1" 'map(select(.headRefName == $b)) | .[0].number // empty'
  fi
}

forge_resolve_thread() {
  forge_set_thread "$1" "$2" true
}

forge_reopen_thread() {
  forge_set_thread "$1" "$2" false
}

forge_set_thread() {
  local n=$1 id=$2 on=$3 mutation=unresolveReviewThread
  if [ "$FORGE" = gitlab ]; then
    forge_cli glab api --method PUT "projects/:id/merge_requests/$n/discussions/$id" -f resolved="$on" >/dev/null
  else
    [ "$on" != true ] || mutation=resolveReviewThread
    forge_cli gh api graphql -f query="mutation(\$id:ID!){$mutation(input:{threadId:\$id}){thread{isResolved}}}" -F id="$id" >/dev/null
  fi
}
