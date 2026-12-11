def nonempty: type == "string" and length > 0;
def dups:
  [.[].id | select(nonempty)]
  | group_by(.)
  | map(select(length > 1)[0])
  | map({rule: "duplicate-id", detail: .});
def field_issues($pending):
  .[]
  | (if (.id | nonempty | not) then {rule: "empty-id", detail: "missing id"} else empty end),
    (if (.text | nonempty | not) then {rule: "empty-text", detail: (.id // "")} else empty end),
    (if (.source | nonempty | not) or (.source_ok | not)
      then {rule: "bad-source", detail: (.id // "")} else empty end),
    (if (.test | nonempty | not) then
        if $pending then empty else {rule: "pending-test", detail: (.id // "")} end
      elif (.test_ok | not) then {rule: "bad-test", detail: (.id // "")}
      elif (.id_in_test | not) then {rule: "id-not-in-test", detail: (.id // "")}
      else empty end);
def missing($plan_ids):
  if ($plan_ids | length) == 0 then empty
  else
    ($plan_ids[]) as $id
    | select([.[].id | select(nonempty)] | index($id) | not)
    | {rule: "missing-id", detail: $id}
  end;
def extra($plan_ids):
  if ($plan_ids | length) == 0 then empty
  else
    (.[].id | select(nonempty)) as $id
    | select($plan_ids | index($id) | not)
    | {rule: "extra-id", detail: $id}
  end;
def violations($plan; $pending):
  . as $reqs
  | [
      ($reqs | dups[]),
      ($reqs | field_issues($pending)),
      ($reqs | missing($plan.ids // [])),
      ($reqs | extra($plan.ids // []))
    ];
def status($r; $runs; $do_run):
  if ($r.test | length) == 0 then "pending"
  elif $do_run then ($runs[$r.test_file] // "fail")
  else "mapped"
  end;
def report($reqs; $v; $runs; $do_run):
  {
    skip: false,
    requirements: [$reqs[] | {id, text, source, test, status: status(.; $runs; $do_run)}],
    violations: $v
  };

if $inn.mode == "violations" then $inn.reqs | violations($inn.plan; $inn.pending)
else report($inn.reqs; $inn.v; $inn.runs; $inn.do_run)
end
