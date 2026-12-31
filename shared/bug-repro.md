# Bug repro

When the task is a bug (`kind` bug, triage class bug, or a fix), reproduce it and record one writeup before plan or product edits. Template: [bug.md](../development/plan/align/assets/templates/bug.md). Checker: `development/plan/align/scripts/check-bug-writeup.sh`. Align owns reproduction; intake only admits the signal.

## Writeup

One owner file: align `bug.md` (or a dated intake issue until that path is removed). Plans, tickets, and PRs link it; they do not paste the seven sections ([source-of-truth](source-of-truth.md)). Headings in this order:

1. Issue description
2. Steps to reproduce
3. Expected outcome
4. Actual outcome
5. Impact of the issue
6. Root-cause hypotheses — one or more; each has one or more fix hypotheses
7. What to monitor — UI, logs, traces, or DB in a deployed environment

Then **Evidence** and **Recreate** (`possible` | `needs-context`).

## Evidence

Binaries stay out of git ([privacy](../repo/PRIVACY.md); plan-folder cap in [verify-change](../development/build/verify-change/verify-change.md)).

| Kind | Lives | Ref in the Evidence table |
|---|---|---|
| Script or step list | Topic sibling `docs/align/<topic>/repro.sh` (or `repro.md` when a script cannot); copy into the plan folder when planning | repo path |
| Screenshot, video | Tracker ticket attachment when a tracker is used; else upload (`verify-change_upload-evidence.mjs`) and inline `![alt](url)` on the PR | URL |
| Log, trace, query excerpt | Text in Actual outcome and What to monitor; optional sibling `.txt` under the evidence size cap | path |

`Recreate: possible` only when a command, click, or query showed the actual outcome and Evidence has a script, screenshot, or video of that. `check-bug-writeup.sh --ready` exits 0.

Implementer opens every Evidence ref before a product edit. Verify re-runs the steps or script; Proof row: expected outcome holds. UI: after screenshot or video on the PR.
