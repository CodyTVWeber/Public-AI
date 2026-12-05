BOT_RE='(^|[-_.\[])bot($|[-_.0-9\]])|^(dependabot|renovate)'
OURS_RE='^[[:space:]]*🤖[[:space:]]+_Posted by [^\n]*\(AI\)'
OURS_JQ='def ours($b): (($b // "") | test($ours; "")); def human($u): (($u // "") | test($re; "i") | not);'

extra_json() {
  if [ "$FORGE" = gitlab ]; then extra_gitlab "$1"; else extra_github "$1"; fi
}

hash_text() {
  printf '%s' "$1" | cksum | cut -d' ' -f1
}

extra_gitlab() {
  local n=$1 mr disc appr commits sha stat me
  mr=$(forge_cli glab api "projects/:id/merge_requests/$n") || die 3 "glab failed for MR $n"
  disc=$(forge_api "projects/:id/merge_requests/$n/discussions?per_page=100") || die 3 "glab failed for discussions"
  appr=$(forge_cli glab api "projects/:id/merge_requests/$n/approvals") || die 3 "glab failed for approvals"
  commits=$(forge_api "projects/:id/merge_requests/$n/commits?per_page=100") || die 3 "glab failed for commits"
  sha=$(printf '%s' "$mr" | jq -r '.sha // empty')
  stat=$(forge_api "projects/:id/repository/commits/$sha/statuses?per_page=100") || die 3 "glab failed for statuses"
  me=$(forge_cli glab api user | jq -r '.username // empty') || die 3 "glab failed for user"
  jq -n --argjson mr "$mr" --argjson disc "$disc" --argjson appr "$appr" --argjson commits "$commits" \
    --argjson stat "$stat" --arg me "$me" --arg re "$BOT_RE" --arg ours "$OURS_RE" --arg dh "$(hash_text "$(printf '%s' "$mr" | jq -r '.description // ""')")" '
    '"$OURS_JQ"'
    {me: $me, title: $mr.title, description: ($mr.description // ""), desc_hash: $dh,
     labels: ($mr.labels // []), draft: ($mr.draft // false), target: $mr.target_branch,
     merge_status: ($mr.detailed_merge_status // null),
     reviewers: [($mr.reviewers // [])[].username],
     approvals: [($appr.approved_by // [])[].user.username],
     checks: [$stat[] | {name: .name, status: (if .status == "success" then "success"
                                              elif .status == "failed" then "failed" else "pending" end)}],
     commits: [$commits[] | {sha: .id, email: .author_email}],
     notes: [$disc[] | select(.notes[0] != null and ((.notes[0].system // false) | not)
                              and (any(.notes[]; .resolvable // false) | not) and human(.notes[0].author.username)
                              and (ours(.notes[0].body) | not))
             | {id: (.notes[0].id | tostring), author: .notes[0].author.username, body: (.notes[0].body // "" | .[0:200])}],
     resolved_threads: [$disc[] | select(any(.notes[]; .resolvable // false))
                        | select(all(.notes[] | select(.resolvable // false); .resolved // false))
                        | select(human(.notes[0].author.username) and (ours(.notes[0].body) | not)) | .id],
     last_authors: ([$disc[] | select(any(.notes[]; .resolvable // false))
                     | {key: .id, value: ([.notes[] | select((.system // false) | not)] | last | .author.username)}]
                    | from_entries),
     last_notes: ([$disc[] | select(any(.notes[]; .resolvable // false))
                   | {key: .id, value: ([.notes[] | select((.system // false) | not)] | last | .id | tostring)}]
                  | from_entries),
     last_ours: ([$disc[] | select(any(.notes[]; .resolvable // false))
                  | {key: .id, value: ours([.notes[] | select((.system // false) | not)] | last | .body)}]
                 | from_entries)}'
}

extra_github() {
  local n=$1 pr gq disc me owner repo
  owner=${PROJECT%%/*}
  repo=${PROJECT#*/}
  pr=$(forge_cli gh pr view "$n" --json title,body,labels,isDraft,baseRefName,reviewRequests,latestReviews,commits,comments,mergeStateStatus,statusCheckRollup) ||
    die 3 "gh failed for PR $n"
  gq='query($owner:String!,$name:String!,$number:Int!){repository(owner:$owner,name:$name){pullRequest(number:$number){reviewThreads(first:100){nodes{id isResolved firstc: comments(first:1){nodes{body author{login}}} lastc: comments(last:1){nodes{id body author{login}}}}}}}}'
  disc=$(forge_cli gh api graphql -f query="$gq" -F owner="$owner" -F name="$repo" -F number="$n" |
    jq -c '.data.repository.pullRequest.reviewThreads.nodes // []') || die 3 "gh failed for review threads"
  me=$(forge_cli gh api user | jq -r '.login // empty') || die 3 "gh failed for user"
  jq -n --argjson pr "$pr" --argjson disc "$disc" --arg me "$me" --arg re "$BOT_RE" --arg ours "$OURS_RE" --arg dh "$(hash_text "$(printf '%s' "$pr" | jq -r '.body // ""')")" '
    '"$OURS_JQ"'
    {me: $me, title: $pr.title, description: ($pr.body // ""), desc_hash: $dh,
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
