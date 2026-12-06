---
name: verify-change
description: Assemble proof on the PR from pyramid tests and plan-folder scripts already written. Use when opening or updating a PR/MR, when the user says verify, /verify, /verify-change, or as the verify phase of plan-implement-review-watch (after review, before watch).
argument-hint: "[PR/MR number or branch] [plan path]"
---

# Verify the change

Own stage after review, before watch. Watch (pre-merge pipeline and threads) may start during verify; marking ready for review or merging still needs verify done. Letters: P, I, R, **V**, W (PIRVW; APIRVW when align is on). Not a review stage. The PR description is the proof.

Plan and align already named the observables ([pyramid](references/pyramid.md)). ATDD and script implementers already wrote the top-of-pyramid tests and the plan-folder recipe. This stage runs that work, adds only extra checks that are still useful, and puts evidence on the PR. It does not write the tests or the recipe.

The reviewer's job is to look at that evidence and say yes.

## Completion

Done when all of these hold:

- `check-pyramid.sh <plan>` exits 0 (skip line when there is no runtime behavior)
- Writer=`atdd` rows pass (the commands or files the plan names)
- Plan-folder `*.sh` ran; stdout on the PR (omit the folder when kinds is empty)
- `repo/run-all.sh --changed <base>` exits 0. When `repo/activate-ai.mjs` reports a full suite, `repo/check-test-time.sh` exits 0 instead; over budget → [speed-up](../../../engineering/speed-up/SKILL.md)
- Extra manual checks only for gaps those rows do not cover
- The PR body is the [platter](references/platter.md): **Where**, **Diagram** (runtime only), **Proof** with Claim, Kind, Checked, Result, and **Try it** (one paste block bootstrapping the plan-folder `try-it.sh`; see platter)
- `check-pr-body.sh`, `proof-check.sh` (with `kinds.json` when present), `check-evidence-dir.sh` when the folder exists, `evidence-check.sh` for media all pass; the description is posted only by `post-description.sh`, which runs those gates first
- Static-analysis gate read from the CI log, not only the pipeline status ([watch](../../ship/watch/watch.md) Quality gate)
- Docs-only: **no behavior change** line, no invented screenshots or scripts
- Bug: re-run the writeup steps or `repro.sh`; Proof row that expected outcome holds; UI → after screenshot or video on the PR ([bug-repro](../../../shared/bug-repro.md))

Who may merge: merge policy (`repo/ai-risk/rules/merge-policy.md`). Proof does not change it.

## Assemble, do not author

1. `scripts/check-pyramid.sh <plan.md>`
2. Run each Writer=`atdd` row; run `repo/run-all.sh --changed <base>`. A full suite from that selector → `repo/check-test-time.sh` instead
3. Run each plan-folder `*.sh`; copy tiny stdout into `out/`
4. Capture extra UI or video only when a plan observable has no passing test or script
5. Fill `assets/pr-body.md` from that evidence

Missing tests or scripts → not this stage's job to write them. Send a verify-round to the matching implementer. Fill `kinds.json` only so the PR can show the miss.

Standalone `/verify` with no prior atdd/script implementers: run what exists; still do not invent a pyramid the plan never named.

## Kinds

Use `kinds.json` already in the plan folder. Menu: [kinds](references/kinds.md). Empty `kinds: []` means no product evidence. `diff-scope.sh` is a hint when the file is missing.

## Change types

Timing is the pull request, before merge. The predicate is `development/shared/success/scripts/define.sh`. Record `cross_layer` from stdout; do not reconcile layers.

| Type | Sub-skill |
| --- | --- |
| UI | [`verify-ui`](../verify-ui/verify-ui.md) (proof plus a UI issue pass on rendered screens) |
| Database | [`verify-database`](../verify-database/verify-database.md) |
| Backend | no sub-skill; `status: noted`. Kinds `curl` and `log` still apply |
| Client | no sub-skill; `status: noted`. Kinds `log` and `video` still apply |
| Edge | no sub-skill; `status: noted`. Local evidence `script` and `diagram` |

## Database

A diff that adds or replaces a database object loads [`verify-database`](../verify-database/verify-database.md). Procedure lines stay in [database](references/database.md).

## No product evidence

Docs, comments, rules text, renames, formatting, or any diff with no runtime behavior: skip line in **Verification**, `kinds: []` and a `reason`. Do not invent screenshots, videos, curls, queries, or scripts.

On the PR: Build, Review guide, and a **no behavior change** line. The Proof table may be one row that says that. No Try it script.

Skip plan-folder scripts. `kinds.json` plus `evidence.md` (index only) are enough if the folder exists. Omit the folder when there is no recipe to keep.

## Plan folder

`scripts/plan-dir.sh <plan.md>` → `{plan, stem, dir}`. `dir` is the sibling folder named like the plan file (no `.md`). Script implementers commit the recipe there during implement. This stage runs it.

| File | Holds |
| --- | --- |
| `kinds.json` | `{kinds, reason}` |
| `*.sh` | The recipe a reviewer re-runs; `try-it.sh` is the Try it script, from `assets/try-it.sh` |
| `*.sql` | Read-only queries when kind `query` is picked and no script already runs them |
| `evidence.md` | Claims, commands, PR URL, links into the description. Tiny text snippets only |
| `out/*` | Script and pyramid-test stdout when it fits the size cap |

Never commit images, video, or other binaries. Those go on the PR. `check-evidence-dir.sh <dir>` fails binaries and files over 32KiB. `--allow-pending` before the PR exists. Exit 1 prints `missing[]`.

## PR description

Fill `assets/pr-body.md` and [platter](references/platter.md). The body makes saying yes a breeze: Where, Diagram, Proof, Try it.

1. **What changed.** Link the task; do not retell it
2. **Where.** Link each changed place and the screen URL or endpoint
3. **Diagram.** One mermaid of the changed hop (omit when the diff has no runtime behavior)
4. **Proof.** Columns Claim, Kind, Checked, Result. UI: images and/or video of the rendered screen, embedded in the body (test-output screenshots don't count; behavior → video). Edge: script path and stdout
5. **Try it.** Runnable from nothing: one `sh` block (at most 15 lines) that clones the branch to a temp dir and runs `<plan-dir>/try-it.sh` (clone, build, run, check, tear down). Inline A only for a deployed URL ([platter](references/platter.md)). Numbered steps only for what a script cannot do, each with what to see. Then Risk, Review guide, Build

Open or update the description only through `scripts/post-description.sh <body-file> <scope.json> <n> [--evidence-dir <dir>]`: it runs `check-pr-body.sh`, `proof-check.sh`, and `check-evidence-dir.sh`, then the forge update (`glab` or `gh`), and posts nothing when a gate fails (exit 1). Never chain the gates and the update with `;` or separate calls: a failing body would post anyway. `--dry-run` stops before the forge call

Title edits keep the draft marker (GitLab `Draft: ` prefix): dropping it marks the MR ready. Never change draft state

Match proof to the solution. Use the kinds already picked. A still image does not cover a click, type, motion, or sequence. A backend or database change a person reaches through the product also uses that screen's video.

## Capture

- Media stays out of git. Attach to the PR so the forge hosts it. GitLab: `development/build/implement/scripts/upload-evidence.mjs` is the only upload path (`glab api .../uploads -F file=@` returned HTTP 400)
- Run `development/build/implement/scripts/evidence-check.sh <files> --before <b> --after <a>` first. Exit 1 = failed capture
- Open every image and play every video. Blank frame, error page, or login wall = capture again
- Before = checkout of the base branch, built on its own. Not this branch
- Fake or local data only. No production rows, secrets, or real personal data
- Text that fits the plan-folder cap may be copied next to the plan so the plan still points at what passed
- App cannot run here: say so in the PR and still leave Try it

## Running the app

- Start each server as a host background run (Bash tool `run_in_background`) of the plain start command: no `exec`, no `cd dir &&` prefix, no redirect (the permission checker denies that form). Set the directory by tool argument or the script's `--dir`; the log by the app's own log flag
- A port range per PR (for example 10 ports from a base unique to the PR). Port taken → pick the next free one; never kill its holder ([avoid-approval-commands](../../../shared/avoid-approval-commands.md))
- Stop only the servers you started, by the host background-task stop
- Before the final report, list orphan servers still listening in the range (pid, port) and stop yours

## Upstream outage

A service the proof needs is down (off-hours test environments): retry once. Still down → Proof row `not verified: <service> <status or timeout> at <UTC time>`; keep what did render. Never stub, mock, or fake evidence.

## Not ready

`development/build/implement/scripts/proof-check.sh <body-file> <scope.json>` (put `kinds` from `kinds.json` into scope when present). Exit 1 lists `missing[]`. Then `check-evidence-dir.sh` and `check-pyramid.sh`. Then:

- A claim with no proof row
- Still image standing in for a behavior
- Runtime change with no Diagram section
- Where with no markdown link or path
- Edge function with no script stdout in Proof
- Try it over 8 steps, a step with no expected sight, an API/CLI check that is not a clone-and-run bootstrap (or inline A on a deployed URL), or a Try it that assumes a running app
- Proof showing a failure: fix the product, capture again
- Top-of-pyramid tests or scripts missing: resume the atdd or script implementer, not this stage

By-eye checks live in [`review-proof`](../../review/review-proof/review-proof.md). That skill is this phase's check, not a review stage.

## Chain

`pir-args` inserts `verify` after `review` when the run includes watch and lacks verify. `/apir`, `/pir`, and `/ir` do not insert. `/verify`, `apirv`, `pirv`, and watch-range aliases include verify. Product wrong → orchestrator may run up to 3 more implement → review → verify cycles (`inc-verify-round`, separate from the original 3). Thin description stays in this phase. Missing recipe → resume the script or atdd implementer. `pi` / `implement-only`: implement still proves. Standalone: `/verify` or `phases=verify`. Review-only stays review.

## Scripts

| Script | Use |
| --- | --- |
| `scripts/check-pyramid.sh <plan>` | Plan Verification section: layers, cases, caps, AC coverage |
| `scripts/check-pr-body.sh <body>` | Headers, tier, review guide, Try it A/B, placeholders |
| `scripts/post-description.sh <body> <scope.json> <n>` | Runs the body, proof, and evidence gates, then updates the description; no post on a failed gate |
| `scripts/plan-dir.sh <plan.md>` | Sibling folder path |
| `scripts/check-evidence-dir.sh <dir>` | Recipe gate: kinds, scripts, size, no binaries |
| `../implement/scripts/proof-check.sh` | Body vs picked kinds |
| `../implement/scripts/evidence-check.sh` | Media files on disk |
