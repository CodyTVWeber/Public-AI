---
name: review-proof
description: Check whether a PR/MR description proves the change (platter sections, screenshots, video, script or query output) per verify-change. Used by the verify phase, not a review stage. Usable alone for "does this PR prove itself".
argument-hint: "[PR/MR number | branch] [plan path]"
---

# review-proof

Check for the [verify](../../build/verify-change/verify-change.md) phase. Not a stage of [review](../review/review.md). Findings: format per [review](../review/review.md). Read-only.

## Check (blocking)

Follow [`verify-change`](../../build/verify-change/verify-change.md). Description = the proof. Goal: a reviewer can look at it and say yes.

1. Plan path given → `development/build/verify-change/scripts/check-pyramid.sh <plan>`. Exit 1 → each violation = bug-severity finding
2. `development/chains/plan-implement-review/scripts/diff-scope.sh <base> > scope.json`. Plan path given and sibling dir exists: merge `kinds.json` into scope (`jq --slurpfile k kinds.json '. + {kinds: $k[0].kinds}'`)
3. `development/build/implement/scripts/proof-check.sh <body-file> scope.json`. Exit 1 → each `missing[]` item = bug-severity finding
4. Sibling dir exists → `development/build/verify-change/scripts/check-evidence-dir.sh <dir>`. Exit 1 → each `missing[]` = bug. Docs-only or empty kinds with no dir is a pass
5. Evidence files on disk → `development/build/implement/scripts/evidence-check.sh <files> --before <b> --after <a>`. Exit 1 → failed capture

Judge by eye what scripts can't:

| Check | Fail when |
|---|---|
| Build | The run is red |
| No product evidence | Diff has runtime behavior, or the "no behavior change" line is a lie |
| Look of a screen | Image blank or login wall, or before captured on the feature branch |
| Inline media | Screenshot or video is a local path, a cloud-agent artifact URL, or a bare link instead of `![alt](url)` ([inline-media](../../build/verify-change/references/inline-media.md)) |
| Behavior | A click, type, motion, or sequence has no short video |
| Backend, Database | Response, trace, or result doesn't show the change, or database not named |
| Diagram | Missing on a runtime change |
| Where | No markdown link or path |
| Proof | Result or stdout missing |
| Edge | Edge function has no re-runnable script in Proof |
| Try it | No clone-and-run block for `try-it.sh`, a block over 15 lines or with a placeholder, a localhost URL assuming a running app, or a step that omits the action or the expected sight |
| Bug repro | Writeup Evidence unread, or the re-run still shows the intake actual outcome |

- Open every image. Play every video. Judge by eye, not filenames
- Any fail → `fix required`. Missing proof for a runtime change = bug-severity finding
- Empty `kinds` on a docs, comment, rename, or formatting diff is a pass
