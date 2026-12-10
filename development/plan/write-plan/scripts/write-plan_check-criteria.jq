def emptyish: . == "" or test("^(TBD|TODO|\\?|xx|fill-?in)$"; "i");
def header_ok:
  length >= 4
  and (.[0] | ascii_downcase) == "id"
  and (.[1] | ascii_downcase) == "criterion"
  and ((.[2] | ascii_downcase) == "change" or (.[2] | ascii_downcase) == "planned change")
  and (.[3] | ascii_downcase) == "source";
def none: (.location | ascii_downcase) == "none";
def source_miss(inn):
  (inn.required - (inn.sources | map(.type))) | map({rule:"missing-source-type", detail:.});
def source_files(inn):
  inn.sources | map(select((none | not) and (.found | not)) | {rule:"missing-source-file", detail:.location});
def row_rule:
  . as $r
  | [
      (if $r.id == "" then {rule:"empty-cell", detail:$r.id}
       elif ($r.id | emptyish) then {rule:"placeholder", detail:$r.id} else empty end),
      (if $r.criterion == "" then {rule:"empty-cell", detail:$r.id}
       elif ($r.criterion | emptyish) then {rule:"placeholder", detail:$r.id} else empty end),
      (if $r.change == "" then {rule:"unmapped", detail:$r.id}
       elif ($r.change | emptyish) then {rule:"placeholder", detail:$r.id} else empty end),
      (if $r.source == "" then {rule:"no-source", detail:$r.id}
       elif ($r.source | emptyish) then {rule:"placeholder", detail:$r.id} else empty end)
    ][];
. as $in
| if $in.skip then []
  elif ($in.has_heading | not) then
    if ($in.acs | length) > 0 then [{rule:"missing-heading", detail:"AC items with no Criteria section"}]
    else [] end
  else
    source_miss($in)
    + source_files($in)
    + (
        if ($in.header | length) == 0 then [{rule:"no-table", detail:"Criteria heading with no table"}]
        elif ($in.header | header_ok | not) then [{rule:"bad-header", detail:($in.header | join("|"))}]
        else
          ($in.rows | map(row_rule))
          + ($in.acs - ($in.rows | map(.id)) | map({rule:"uncovered-criterion", detail:.}))
          + ($in.rows | map(.id) | group_by(.) | map(select(length > 1) | {rule:"duplicate-id", detail:.[0]}))
        end
      )
  end
