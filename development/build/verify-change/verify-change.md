---
name: verify-change
description: Assemble proof on the PR from pyramid tests and plan-folder scripts already written. Use when opening or updating a PR/MR, when the user says verify, /verify, /verify-change, or when a chain names verify.
argument-hint: "[PR/MR number or branch] [plan path]"
---

# Verify the change

Own stage after review, before watch. Watch (pre-merge pipeline and threads) may start during verify; marking ready for review or merging still needs verify done. Letters: P, I, R, **V**, W (PIRVW; APIRVW when align is on). Not a review stage. The PR description is the proof.

Proof claims start from the request `## Testing Strategy`, then the plan pyramid ([pyramid](references/pyramid.md)). ATDD, test, and script implementers wrote the top-of-pyramid tests, the declared gate, or the plan-folder recipe. This stage runs them, adds only still-useful checks, and puts evidence on the PR. The reviewer looks at it and says yes. UI leaves on the request (flows, visual / UI-grader, accessibility, responsive and dark mode) are the screens to show.

App repos: [repo declaration](references/verify-change_repo-declaration.md) (`.ai/verify.json`). Missing file → Public-AI defaults.

Medium and high changes, after tests and deterministic checks pass: [recoverable-change](../../../shared/recoverable-change.md). Verify depth (proof volume): [tier-depth](../../../shared/tier-depth.md).

## Completion

Done when all of these hold:

- `check-pyramid.sh <plan>` exits 0 (skip line when no runtime behavior). `## Test layers` is the same section as `## Verification`. Writer=`atdd` rows pass as tests; Writer=`test` rows pass as the declared gate; plan-folder `*.sh` ran only when that folder exists (omit it when the declared gate is the proof or kinds is empty)
- Numbered sidecar: `scripts/verify-change_check-requirements.sh <plan> --run` exits 0; each id in the report ([strict-requirements](../../../shared/strict-requirements.md))
- Declared `gate` exits 0 (`verify-change_resolve.sh`, then run `gate`; Public-AI default `repo/run-all.sh --changed {base}`). When that selector reports a full suite, `repo/check-test-time.sh` exits 0 instead; over budget → [speed-up](../../../engineering/speed-up/SKILL.md). Then `end_gate` when the declaration sets it
- The PR body is the [platter](references/platter.md): **Where**, **Diagram** (runtime only), **Proof** with Claim, Kind, Checked, Result, and **Try it** (B plan-folder `try-it.sh`, C clone + declared gate or test command, or A deployed URL)
- Body and proof gates pass; `check-evidence-dir.sh` only when the plan folder exists; `evidence-check.sh` for media; the description is posted only by `post-description.sh` (exit 4 writes a fallback file when the forge CLI cannot write)
- Quality gate from resolve `ci`: `auto` → CI log; `local` → declared gate stdout; `dispatch` → trigger `ci_workflow` and wait, else the local gate ([watch](../../ship/watch/watch.md) Quality gate)
- Docs-only: **no behavior change** line only (see No product evidence)
- Bug: re-run the writeup steps or `repro.sh`; Proof row that expected outcome holds; UI → after screenshot or video on the PR ([bug-repro](../../../shared/bug-repro.md))

Who may merge: `merge-policy.sh` (path from `.ai/verify.json` `merge_policy`, else `docs/rules/ai-merge-policy.md`). Proof does not change it.

## Fast path

Time goes to gates, builds, captures, app starts, and idle sleeps. Never idle. Evidence follows change type: UI → capture/video; logic → gate stdout; docs → no product evidence.

1. First tool call: `scripts/verify-change_resolve.sh` and `scripts/verify-change_run.sh --plan P --dry-run` (pyramid, requirements, gate, end_gate). Assemble steps 1–3
2. UI kinds (`image` or `video`) only: start the "after" build; "Before": `scripts/before-fresh.sh /tmp/pir-<topic>/evidence/before/before.json <base-ref>` exit 0 → reuse; exit 1 → clone the base and build it too. `scripts/verify-change_capture-before-after.sh --topic T --base-ref R --build C --start 'C {port}' --path P` does capture in one call. Logic, api-without-UI, and docs skip capture
3. Wait with `scripts/wait-until.sh` (`--port`, `--log` with `--match`, `--exit-file`); never a fixed `sleep N`
4. While any long job runs, draft the PR body from gate stdout and upload ready UI evidence; batch independent probes (`ls`, `grep`, `cat`) into one call

## Too slow

User says verify is taking too long: cut to the steps still needed and keep going. Never stop or discard the running worker. A conditional ("if it takes too long") is not a skip.

## Lead hand-off

Lead hands verify to a worker with a one-line brief (plan path, branch, MR number, kinds). Lead does not read this skill or tell the worker to read it first; the worker's first tool call is resolve + the declared gate (Fast path). Capture only when kinds include `image` or `video`.

## Assemble, do not author

1. `scripts/check-pyramid.sh <plan.md>`
2. Run each Writer=`atdd` row; run the resolved `gate`; run `end_gate` when set. A full suite from a Public-AI selector → `repo/check-test-time.sh` instead. Numbered sidecar: `scripts/verify-change_check-requirements.sh <plan> --run`
3. If the plan sibling folder exists, run each `*.sh`; copy tiny stdout into `out/`. If it does not exist, skip. This stage does not create the folder
4. Capture extra UI or video only when kinds include `image` or `video`, or a plan observable has no passing test, script, or gate
5. Fill `assets/pr-body.md` from that evidence. Scope `kinds` from `kinds.json` when present, else `build` when Writer=`test`, else `[]` on the skip line

Missing tests or scripts → not this stage's job to write them. Send a verify-round to the matching implementer. Fill `kinds.json` only so the PR can show the miss, and only when the folder already exists. Standalone `/verify` with no prior implementers: run what exists; invent no pyramid and no plan folder.

## Kinds

Use `kinds.json` already in the plan folder. Menu: [kinds](references/kinds.md). Empty `kinds: []` means no product evidence. `diff-scope.sh` is a hint when the file is missing. No folder: derive `build` for Writer=`test`, else follow change type (UI → `image`/`video`; logic → `build`/`log`).

## Change types

Timing is the pull request, before merge. The predicate is `development/shared/success/scripts/define.sh`. Record `cross_layer` from stdout; do not reconcile layers.

| Type | Sub-skill |
| --- | --- |
| UI | [`verify-ui`](../verify-ui/verify-ui.md) (proof plus a UI issue pass on rendered screens) |
| Database | [`verify-database`](../verify-database/verify-database.md) (a diff that adds or replaces a database object; lines in [database](references/database.md)) |
| Backend | no sub-skill; `status: noted`. Kinds `curl` and `log` still apply |
| Client | no sub-skill; `status: noted`. Logic: kinds `build` and `log`. Screen behavior: `video` |
| Edge | no sub-skill; `status: noted`. Local evidence `script` and `diagram` |
| Device | no sub-skill; `status: noted`. Device ↔ gateway/bridge: run against a real-wire [emulator](references/device-emulator.md); kinds `script`, `log`, optional `diagram` |

## Copy-only UI

UI change that only adds, removes, or rewords static copy (no new behavior, no new data flow): proof is a built-bundle grep plus one "after" screenshot; no before build: `scripts/verify-change_capture-before-after.sh --copy-only --grep TEXT ...`. Write no plan-folder scripts, no `try-it.sh`, no kinds or evidence files; commit nothing beyond product files. Any recipe lives in `/tmp` or the MR body only. Matches depth `fast` / low copy rows in [tier-depth](../../../shared/tier-depth.md#ui-evidence); no video.

## No product evidence

Docs, comments, rules text, renames, formatting, or any diff with no runtime behavior: skip line in **Verification**, `kinds: []` and a `reason`. Do not invent screenshots, videos, curls, queries, or scripts.

On the PR: Build, Review guide, and a **no behavior change** line (Proof may be that one row). No Try it script.
Skip plan-folder scripts; `kinds.json` plus index-only `evidence.md` suffice. Omit the folder when no recipe exists.

## Plan folder

`scripts/plan-dir.sh <plan.md>` → `{plan, stem, dir}`. `dir` is the sibling folder named like the plan file (no `.md`). Optional: omit it when proof is the declared gate or kinds is empty. Plan does not create it. This stage does not create it. Script implementers commit the recipe there during implement only for `script` / `curl` / `query` kinds. Repo without a `docs/plans/` convention: plan and `dir` stay in a scratch path, never in the product MR.

| File | Holds |
| --- | --- |
| `kinds.json` | `{kinds, reason}` |
| `*.sh` | The recipe a reviewer re-runs; `try-it.sh` is the Try it B script (one per dated plan, one-off checks of this MR, from `assets/try-it.sh`) |
| `*.sql` | Read-only queries when kind `query` is picked and no script already runs them |
| `evidence.md` | Claims, commands, PR URL, links into the description. Tiny text snippets only |
| `out/*` | Script and pyramid-test stdout when it fits the size cap |

Never commit images, video, or other binaries on the product branch. Upload them ([inline-media](references/inline-media.md)). `check-evidence-dir.sh <dir>` fails binaries and files over 32KiB. `--allow-pending` before the PR exists. Exit 1 prints `missing[]`. Skip the check when `dir` does not exist.

## PR description

Fill `assets/pr-body.md` and [platter](references/platter.md). The body makes saying yes a breeze: Where, Diagram, Proof, Try it.

1. **What changed.** Link the task; do not retell it
2. **Where.** Link each changed place and the screen URL or endpoint
3. **Diagram.** One mermaid of the changed hop (omit when the diff has no runtime behavior)
4. **Proof.** Columns Claim, Kind, Checked, Result. UI: images and/or video of the rendered screen, **inline** in the body (`![alt](url)`; test-output screenshots don't count; behavior → video). Logic: declared-gate stdout. Edge: script path and stdout
5. **Try it.** Runnable from nothing: one `sh` block (at most 15 lines). B: clone and bash `<plan-dir>/try-it.sh` (clone, build, run, check; self-cleans, or with a manual step leaves the app up, opens the page, prints MANUAL STEPS, `--check`, and `--stop`). C: clone and run the declared gate or a test command. A: inline checks of a deployed URL ([platter](references/platter.md)). Plan not committed (repo or org bars dated plan files): upload `try-it.sh` with `scripts/verify-change_upload-evidence.mjs`, link it, and the block becomes a download link plus `bash ~/Downloads/try-it.sh`; never commit it. Lasting behavior is an `atdd` row ([pyramid](references/pyramid.md) triage). Numbered steps only for what a script cannot do, each with what to see. Then Risk, Review guide, Build

Open or update the description only through `scripts/post-description.sh <body-file> <scope.json> <n> [--evidence-dir <dir>]`: it runs `check-pr-body.sh`, `proof-check.sh`, and `check-evidence-dir.sh` when the folder exists, then the forge update (`glab` or `gh`), and posts nothing when a gate fails (exit 1). Never chain the gates and the update with `;` or separate calls: a failing body would post anyway. `--dry-run` stops before the forge call. Forge write failure: copies the body to `--fallback-file` (or `BODY.apply.md`), prints apply instructions, exit 4. Apply that file with the host PR tool; do not retry `gh pr edit` when the CLI cannot write.

Every body edit (docs-only MRs, follow-ups after a push, helper agents) goes through `post-description.sh`; never a bare `glab mr update --description` or `gh pr edit --body`. Docs-only bodies use the light path (`kinds: []`)

User-approved gate deviation: still post one MR at a time with a literal iid in the command; never a loop or a variable that may be empty (`glab mr update` with no iid blanks the description). Read the body back after posting

Title edits keep the draft marker (GitLab `Draft: ` prefix): dropping it marks the MR ready. Never change draft state
Match proof to the kinds picked. A still image does not cover a click, type, motion, or sequence. A backend or database change a person reaches through the product also uses that screen's video.

## Capture

Skip this section when kinds are `build`, `log`, `curl`, `query`, or `script` with no UI.

- Media stays off the product branch and `main`. Upload so the forge hosts it, then paste the returned markdown so it renders **inline** ([inline-media](references/inline-media.md)). Only path: `scripts/verify-change_upload-evidence.mjs` (GitLab project uploads; GitHub orphan `gh-evidence`). Never `glab api .../uploads -F file=@` (HTTP 400). Never `/opt/cursor/artifacts` or `cursor.com` artifact URLs in the body
- Images: `![alt](url)`. GitLab video: the same `/uploads/<hash>/<file>` plays in the MR. GitHub video: `![alt](url)` to the hosted `.mp4`/`.webm` (GitHub.com has no player except `user-attachments`; keep a poster screenshot inline)
- `proof-check.sh` / `verify-change_inline-media.mjs` fail local paths and artifact hosts; `post-description.sh` will not post
- Run `development/build/implement/scripts/evidence-check.sh <files> --before <b> --after <a>` first. Exit 1 = failed capture
- Open every image and play every video. Blank frame, error page, or login wall = capture again
- Before = base checkout built on its own, never this branch; reuse implement's early capture when `before-fresh.sh` says so
- Fake or local data only. No production rows, secrets, or real personal data
- Text that fits the plan-folder cap may be copied next to the plan so the plan still points at what passed
- App cannot run here: say so in the PR and still leave Try it

## Running the app

- Start each server as a host background run (Bash tool `run_in_background`) of the plain start command: no `exec`, no `cd dir &&` prefix, no redirect (the permission checker denies that form). Set the directory by tool argument or the script's `--dir`; the log by the app's own log flag
- A port range per PR (for example 10 ports from a base unique to the PR; before and after each get their own). Port taken → pick the next free one; never kill its holder ([avoid-approval-commands](../../../shared/avoid-approval-commands.md))
- Ready = `wait-until.sh --port <p>` (or `--log <f> --match <ready line>`), not a sleep or a hand-rolled poll
- Stop only the servers you started, by the host background-task stop
- Before the final report, list orphan servers still listening in the range (pid, port) and stop yours

## Upstream outage

A service the proof needs is down (off-hours test environments): retry once. Still down → Proof row `not verified: <service> <status or timeout> at <UTC time>`; keep what did render. Never stub, mock, or fake evidence.

## Not ready

`post-description.sh` already runs `check-pr-body.sh`, `proof-check.sh` (`kinds` from `kinds.json` in scope), and `check-evidence-dir.sh` when the folder exists; exit 1 lists `missing[]`. Exit 4 is fallback, not a failed gate. Also fails:

- A claim with no proof row
- Still image standing in for a behavior
- Runtime change with no Diagram section
- Where with no markdown link or path
- Edge function with no script stdout in Proof
- Try it over 8 steps, a step with no expected sight, an API/CLI check that is not a clone-and-run bootstrap (B, C, or inline A on a deployed URL), or a Try it that assumes a running app
- Proof showing a failure: fix the product, capture again
- Image or video that is a local path, a cloud-agent artifact URL, or a bare link instead of `![alt](url)`
- Requirement test fail: fix the product; never skip, delete, or weaken the test ([strict-requirements](../../../shared/strict-requirements.md))
- Top-of-pyramid tests, gate, or scripts missing, or a Try it check that duplicates a system or API row: resume the atdd or script implementer, not this stage

By-eye checks live in [`review-proof`](../../review/review-proof/review-proof.md). That skill is this phase's check, not a review stage.

## Chain

Runs alone, or when a chain names verify. A chain that omits verify does not run this skill. A product failure goes back to implement. A thin description stays here; a missing recipe resumes the script or atdd implementer. implement still proves when the run has no verify. Standalone: `/verify` or `phases=verify`.

Small tweak after verify passed (style, copy, or size; ≤ ~20 lines; no logic or data change): never re-run verify. Check only the touched thing (one measurement or screenshot per affected width) plus the touched tests; replace only the affected image and add one body line. Batch tweaks; a full re-run only when logic, data, or a flow changes.

## Scripts

| Script | Use |
| --- | --- |
| `scripts/verify-change_resolve.sh [--repo DIR]` | `.ai/verify.json` or Public-AI defaults: gate, end_gate, merge_policy, ci, profile, default_chain, ui_verify |
| `scripts/verify-change_run.sh --plan P [--repo DIR] [--dry-run]` | Pyramid, gate, end_gate, optional evidence dir, body; does not invent files |
| `scripts/check-pyramid.sh <plan>` | Plan Verification (or Test layers): layers, cases, caps, AC coverage |
| `scripts/verify-change_check-requirements.sh <plan> [--pending] [--run]` | Sidecar ids map to tests; `--run` pass/fail per id with `file:line` |
| `scripts/check-pr-body.sh <body> [--repo DIR]` | Headers, tier, review guide, Try it A/B/C, placeholders |
| `scripts/post-description.sh <body> <scope.json> <n>` | Runs the body, proof, and evidence gates, then updates the description; fallback file on forge write failure |
| `scripts/plan-dir.sh <plan.md>` | Sibling folder path |
| `scripts/verify-change_capture-before-after.sh --topic T --build C --start C --base-ref R [--copy-only --grep T]` | Parallel base and after builds, own free ports, ui-capture both, evidence-check; JSON `{before, after, check, ports}`; exit 0/1/2/3 |
| `scripts/before-fresh.sh <before.json> <base-ref>` | Reuse (0) or recapture (1) early before evidence; JSON out |
| `scripts/wait-until.sh --port N / --file P / --log P --match RE / --exit-file P` | Block until ready or the job ends; exit 0 at once, 1 timeout with log tail; replaces `sleep N` |
| `scripts/check-evidence-dir.sh <dir>` | Recipe gate: kinds, scripts, size, no binaries. Skip when dir is absent |
| `scripts/verify-change_upload-evidence.mjs FILE...` | Upload media; JSON `{filename: markdown}` for the body |
| `scripts/verify-change_inline-media.mjs BODY` | Body embeds are forge-hosted and inline |
| `../implement/scripts/proof-check.sh` | Body vs picked kinds, including inline media |
| `../implement/scripts/evidence-check.sh` | Media files on disk |
