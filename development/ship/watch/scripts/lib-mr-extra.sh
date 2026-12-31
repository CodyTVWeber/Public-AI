BOT_RE='(^|[-_.\[])bot($|[-_.0-9\]])|^(dependabot|renovate)'
OURS_RE='^[[:space:]]*🤖[[:space:]]+_Posted by [^\n]*\(AI\)'
OURS_JQ='def nm: ascii_downcase | gsub("\\."; "-"); def ours($b): (($b // "") as $t | ($t | test($ours; "")) and ((($t | capture("^[^\\n]*on behalf of @(?<u>[A-Za-z0-9_.-]+)") | .u | gsub("[_.]+$"; "")) // null) as $u | ($u == null) or ($u | nm) == ($me | nm))); def human($u): (($u // "") | test($re; "i") | not);'

extra_json() {
  if [ "$FORGE" = gitlab ]; then extra_gitlab "$1" "$2"; else extra_github "$1" "$2"; fi
}

hash_text() {
  local h
  h=$(printf '%s' "$1" | cksum)
  printf '%s' "${h%% *}"
}

extra_gitlab() {
  local n=$1 ours=$2 me mr disc appr commits sha stat user head desc
  mr=$(forge_cli glab api "projects/:id/merge_requests/$n") || die 3 "glab failed for MR $n"
  disc=$(forge_cli glab api --paginate "projects/:id/merge_requests/$n/discussions?per_page=100") || die 3 "glab failed for discussions"
  appr=$(forge_cli glab api "projects/:id/merge_requests/$n/approvals") || die 3 "glab failed for approvals"
  commits=$(forge_cli glab api --paginate "projects/:id/merge_requests/$n/commits?per_page=100") || die 3 "glab failed for commits"
  head=$(jq -r '(.sha // ""), (.description // "")' <<<"$mr")
  sha=${head%%$'\n'*}
  desc=${head#*$'\n'}
  [ "$desc" != "$head" ] || desc=""
  stat=$(forge_cli glab api --paginate "projects/:id/repository/commits/$sha/statuses?per_page=100") || die 3 "glab failed for statuses"
  user=$(forge_cli glab api user) || die 3 "glab failed for user"
  me=$(jq -r '.username // ""' <<<"$user")
  jq -nc --slurpfile mrf <(printf '%s' "$mr") --slurpfile disc <(printf '%s' "$disc") --slurpfile apprf <(printf '%s' "$appr") --slurpfile commits <(printf '%s' "$commits") \
    --slurpfile stat <(printf '%s' "$stat") --slurpfile userf <(printf '%s' "$user") --argjson resolved_by_us "$ours" --arg re "$BOT_RE" --arg ours "$OURS_RE" --arg me "$me" --arg dh "$(hash_text "$desc")" '
    '"$OURS_JQ"'
    $mrf[0] as $mr | $apprf[0] as $appr | $userf[0] as $user |
    def norm: map(if type == "array" then . else [.] end) | add // [];
    ($disc | norm) as $D | ($commits | norm) as $C | ($stat | norm) as $S
    | {me: ($user.username // ""), resolved_by_us: $resolved_by_us, title: $mr.title, description: ($mr.description // ""), desc_hash: $dh,
     labels: ($mr.labels // []), draft: ($mr.draft // false), target: $mr.target_branch,
     merge_status: ($mr.detailed_merge_status // null),
     reviewers: [($mr.reviewers // [])[].username],
     approvals: [($appr.approved_by // [])[].user.username],
     checks: [$S[] | {name: .name, status: (if .status == "success" then "success"
                                              elif .status == "failed" then "failed" else "pending" end)}],
     commits: [$C[] | {sha: .id, email: .author_email}],
     notes: [$D[] | select(.notes[0] != null and ((.notes[0].system // false) | not)
                              and (any(.notes[]; .resolvable // false) | not) and human(.notes[0].author.username)
                              and (ours(.notes[0].body) | not))
             | {id: (.notes[0].id | tostring), author: .notes[0].author.username, body: (.notes[0].body // "" | .[0:200])}],
     resolved_threads: [$D[] | select(any(.notes[]; .resolvable // false))
                        | select(all(.notes[] | select(.resolvable // false); .resolved // false))
                        | select(human(.notes[0].author.username) and (ours(.notes[0].body) | not)) | .id],
     last_authors: ([$D[] | select(any(.notes[]; .resolvable // false))
                     | {key: .id, value: ([.notes[] | select((.system // false) | not)] | last | .author.username)}]
                    | from_entries),
     last_notes: ([$D[] | select(any(.notes[]; .resolvable // false))
                   | {key: .id, value: ([.notes[] | select((.system // false) | not)] | last | .id | tostring)}]
                  | from_entries),
     last_ours: ([$D[] | select(any(.notes[]; .resolvable // false))
                  | {key: .id, value: ours([.notes[] | select((.system // false) | not)] | last | .body)}]
                 | from_entries)}'
}

extra_github() {
  local n=$1 ours=$2 me pr gq disc user owner repo
  owner=${PROJECT%%/*}
  repo=${PROJECT#*/}
  pr=$(forge_cli gh pr view "$n" --json title,body,labels,isDraft,baseRefName,reviewRequests,latestReviews,commits,comments,mergeStateStatus,statusCheckRollup) ||
    die 3 "gh failed for PR $n"
  gq='query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{id isResolved firstc: comments(first:1){nodes{body author{login}}} lastc: comments(last:1){nodes{id body author{login}}}}}}}}'
  disc=$(forge_cli gh api graphql -f query="$gq" -F owner="$owner" -F name="$repo" -F number="$n" |
    jq -c '.data.repository.pullRequest.reviewThreads.nodes // []') || die 3 "gh failed for review threads"
  user=$(forge_cli gh api user) || die 3 "gh failed for user"
  me=$(jq -r '.login // ""' <<<"$user")
  jq -nc --slurpfile prf <(printf '%s' "$pr") --slurpfile discf <(printf '%s' "$disc") --slurpfile userf <(printf '%s' "$user") --argjson resolved_by_us "$ours" --arg re "$BOT_RE" --arg ours "$OURS_RE" --arg me "$me" --arg dh "$(hash_text "$(printf '%s' "$pr" | jq -r '.body // ""')")" '
    '"$OURS_JQ"'
    $prf[0] as $pr | $discf[0] as $disc | $userf[0] as $user |
    {me: ($user.login // ""), resolved_by_us: $resolved_by_us, title: $pr.title, description: ($pr.body // ""), desc_hash: $dh,
     labels: [($pr.labels // [])[].name], draft: ($pr.isDraft // false), target: $pr.baseRefName,
     merge_status: ($pr.mergeStateStatus // null),
     reviewers: [($pr.reviewRequests // [])[] | (.login // .name)],
     approvals: [($pr.latestReviews // [])[] | select(.state == "APPROVED") | .author.login],
     checks: [($pr.statusCheckRollup // [])[] | {name: (.name // .context),
        status: (if ((.conclusion // .state // "") | IN("SUCCESS", "NEUTRAL", "SKIPPED")) then "success"
                 elif ((.conclusion // .state // "") | IN("FAILURE", "ERROR", "TIMED_OUT", "CANCELLED")) then "failed"
                 else "pending" end)}],
     commits: [($pr.commits // [])[] | {sha: .oid, email: ((.authors // [])[0].email // "")}],
     notes: [($pr.comments // [])[] | select(human(.author.login) and (ours(.body) | not))
             | {id: (.id | tostring), author: .author.login, body: (.body // "" | .[0:200])}],
     resolved_threads: [$disc[] | select(.isResolved)
                        | select(human((.firstc.nodes // [])[0].author.login) and (ours((.firstc.nodes // [])[0].body) | not)) | .id],
     last_authors: ([$disc[] | {key: .id, value: ((.lastc.nodes // [])[0].author.login // null)}] | from_entries),
     last_notes: ([$disc[] | {key: .id, value: ((.lastc.nodes // [])[0].id // null)}] | from_entries),
     last_ours: ([$disc[] | {key: .id, value: ours((.lastc.nodes // [])[0].body)}] | from_entries)}'
}
