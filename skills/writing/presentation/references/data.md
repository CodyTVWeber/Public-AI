# Data rules

Every number on a slide must survive "where did that come from?"

## Sources, in order of trust

| Source | Use | Verify |
|---|---|---|
| Primary system of record (database, API, tracker, logs) | Counts, durations, rates | Query you can re-run; paginate fully; parse with a real decoder, not string splits |
| Re-runnable export or report | Totals, trends | Re-run a count-only query; reject if counts drift between runs |
| Peer-reviewed research | Claims about people, speed, cognition | Open the primary source; quote the number and its sample |
| Vendor blogs, model memory | Nothing | Don't use |

## Comparing groups

- **Define the cohort first.** Write the roster or filter down and have the user confirm it. Exclude bots and automation accounts
- **Normalize** per person per period. State window and cohort size on the slide
- **Count across all sources** for each member, not one repo, board, or workspace
- **Balance volume with size.** Pair item counts with a size measure (sample enough items; exclude generated files, lockfiles, vendored code)
- **Counts need a size caveat.** Teams slice work differently; check the same-day completion rate
- **Filter non-delivered work by status**, not only resolution (discarded, abandoned, aborted)
- **Proxies need exact matches.** Match a tool's own marker string; never a loose substring (`ai` matches "email", "detail")

## Delegated and AI-produced numbers

- Any number from a subagent, tool, or model is a lead, not a fact
- Re-derive it before it goes on a slide: run the query yourself, check bots and sampling, compare two runs
- If it cannot be re-derived, label it "illustrative" or use `.placeholder`

## On the slide

- Source line under each data strip or table: `[Group] vs [Group] · [system], [window]`
- Caveats, query, and denominators go in `data-notes`
- Estimates are labeled "illustrative"; missing data uses `.placeholder`
- Save the script and aggregated results (no personal names) in `<deck>/data/`
