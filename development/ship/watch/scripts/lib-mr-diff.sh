SNAPSHOT_JQ='
  {state, head_sha, conflicts, behind_target: (.behind_target // 0), merge_status: $x.merge_status,
     pipeline: {status: .pipeline.status, failed_jobs: [.pipeline.failed_jobs[].name]},
     threads: [.threads.human_unresolved[] | . as $t | ($x.last_authors[$t.id] // $t.author) as $last
               | {id, author, file, line, last_author: $last, last_note: (($x.last_notes[$t.id] // $last) | tostring), waiting: ($x.last_ours[$t.id] // false)}],
     bot_count: .threads.bot_count, notes: $x.notes, title: $x.title, desc_hash: $x.desc_hash,
     ticket_keys: ([($x.title // "") + " " + ($x.description // "") | scan("[A-Z][A-Z0-9]+-[0-9]+")] | unique),
     labels: ($x.labels | sort), draft: $x.draft, target: $x.target, me: $x.me,
     reviewers: ($x.reviewers | sort), approvals: ($x.approvals | sort), checks: $x.checks,
     commits: $x.commits, resolved_threads: ($x.resolved_threads // []), resolved_by_us: ($x.resolved_by_us // {})}'

DIFF_JQ='
  def chg($kind; $action; $detail): {kind: $kind, action: $action, detail: $detail};
  def gained($a; $b): ($a // []) - ($b // []);
  def needs($s): $s.conflicts or ($s.behind_target > 0)
                 or (($s.merge_status // "") | ascii_downcase | IN("need_rebase", "conflict", "dirty", "behind"));
  def gate: (.name // "") | test("sonar|quality.?gate"; "i");
  def failed_gates($s): [$s.checks[] | select(gate and .status == "failed") | .name];
  ($prev == null) as $first
  | ($prev // {state: null, head_sha: null, conflicts: false, behind_target: 0, merge_status: null,
               pipeline: {status: null, failed_jobs: []}, threads: [], notes: [], checks: [], commits: [],
               labels: [], reviewers: [], approvals: [], ticket_keys: []}) as $p
  | $cur as $c
  | ($p.resolved_threads // []) as $pres
  | ($c.resolved_threads // []) as $cres
  | ($c.pipeline.status == "failed" and ($p.pipeline.status != "failed" or $p.head_sha != $c.head_sha
      or (gained($c.pipeline.failed_jobs; $p.pipeline.failed_jobs) | length) > 0)) as $newfail
  | [$c.threads[] | select(.id as $i | $pres | index($i))] as $reopened
  | ([$p.threads[] | {key: .id, value: (.last_note // .last_author)}] | from_entries) as $seen
  | [ (if $c.state != "open" and $p.state != $c.state then chg("state"; "report_only"; $c.state) else empty end),
      (if $newfail
       then chg("pipeline_failed"; "fix_ci"; $c.pipeline.failed_jobs)
       elif ($first | not) and $c.pipeline.status != $p.pipeline.status and ($c.pipeline.status | IN("success", "canceled"))
       then chg("pipeline"; "report_only"; $c.pipeline.status) else empty end),
      (if gained(failed_gates($c); failed_gates($p)) | length > 0
       then chg("quality_gate_failed"; "fix_ci"; gained(failed_gates($c); failed_gates($p))) else empty end),
      (([$c.commits[] | select(.sha as $s | ($p.commits | map(.sha) | index($s)) | not)
         | select((.email // "" | ascii_downcase) != $me_email) | .sha[0:8]]) as $other
       | if ($first | not) and ($other | length) > 0 then chg("head_moved_by_other"; "integrate"; $other) else empty end),
      (([$c.threads[] | select(.waiting | not) | select($seen[.id] != .last_note)
         | select(.id as $i | $pres | index($i) | not)
         | {id, author, file, line, last_author, last_note, new: (.id as $i | $seen | has($i) | not)}]) as $act
       | if ($act | length) > 0 then chg("threads"; "triage_comments"; $act) else empty end),
      (if ($reopened | length) > 0
       then chg("thread_reopened"; "triage_comments"; [$reopened[] | {id, author, file, line}]) else empty end),
      (([$p.threads[] | select(.id as $i | $cres | index($i)) | .id]) as $done
       | if ($done | length) > 0 then chg("thread_resolved"; "report_only"; $done) else empty end),
      (([($c.resolved_by_us // {}) | to_entries[] | select(.value[0:8] == ($c.head_sha // "")[0:8])
         | select(.key as $k | $cres | index($k)) | {id: .key, sha: .value}]) as $bad
       | if $newfail and ($bad | length) > 0 then chg("resolved_fix_failed"; "triage_comments"; $bad) else empty end),
      (([$c.notes[] | select(.id as $i | ($p.notes | map(.id) | index($i)) | not) | {id, author, body}]) as $new
       | if ($new | length) > 0 then chg("general_notes"; "triage_comments"; $new) else empty end),
      (if needs($c) and ((needs($p) | not) or $c.behind_target > $p.behind_target or ($c.conflicts and ($p.conflicts | not)))
       then chg("needs_integrate"; "integrate"; {behind_target: $c.behind_target, conflicts: $c.conflicts, merge_status: $c.merge_status})
       else empty end),
      (if ($first | not) and $c.title != $p.title then chg("title"; "replan"; $c.title) else empty end),
      (if ($first | not) and $c.desc_hash != $p.desc_hash then chg("description"; "replan"; "edited") else empty end),
      (if ($first | not) and $c.ticket_keys != $p.ticket_keys then chg("ticket_keys"; "replan"; $c.ticket_keys) else empty end),
      (if ($first | not) and $c.target != $p.target then chg("target"; "replan"; $c.target) else empty end),
      (if ($first | not) and $c.labels != $p.labels then chg("labels"; "report_only"; $c.labels) else empty end),
      (if ($first | not) and $c.draft != $p.draft then chg("draft"; "report_only"; $c.draft) else empty end),
      (if ($first | not) and $c.reviewers != $p.reviewers then chg("reviewers"; "report_only"; $c.reviewers) else empty end),
      (if ($first | not) and $c.approvals != $p.approvals
       then chg("approvals"; "report_only"; {added: gained($c.approvals; $p.approvals), revoked: gained($p.approvals; $c.approvals)})
       else empty end)
    ] as $changes
  | (["fix_ci", "triage_comments", "integrate", "replan", "report_only"]) as $order
  | {first: $first, done: ($c.state != "open"), changes: $changes,
     actions: [$order[] | select(. as $a | $changes | any(.action == $a))], snapshot: $c}'

snapshot_json() {
  jq -c --slurpfile xf <(printf '%s' "$2") "\$xf[0] as \$x | $SNAPSHOT_JQ" <<<"$1"
}

diff_json() {
  jq -nc --slurpfile prevf <(printf '%s' "$1") --slurpfile curf <(printf '%s' "$2") --arg me_email "$3" --argjson pw "${PREV_WAIT:-0}" --argjson wp "$(wait_params)" \
    "\$prevf[0] as \$prev | \$curf[0] as \$cur | $WAIT_JQ $DIFF_JQ | . + {next_wait_s: next_wait(\$pw; \$wp)}"
}
