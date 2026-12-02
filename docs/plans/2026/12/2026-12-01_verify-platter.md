# Verify platter

Date: 2026-12-01
**Branch:** `cursor/verify-platter-a5a8`
**Status:** draft

## Context

Read from: `origin/main` `c493af3`.

`assess.sh`: size medium, vagueness low, `suggest_align` false. `ui` true because the task says UI. There is no screen, so there is no design frame.

Parents already dispatch verify by type through `skills/development/shared/success`. UI local evidence is `image`, `video`, `log`. Database local evidence is `query`, `script`. Backend and client are noted. Edge has no type. The PR body still caps **Try it** at two lines and treats a diagram as a deep-path extra.

The reviewer should open the PR and already have the diagram, the links, the manual steps, the output, and the result.

## Terms

| Term | Meaning |
| --- | --- |
| platter | PR sections Where, Diagram, Proof, Try it. The reviewer follows them and says yes |
| edge | An HTTP handler deployed at the edge. Path hint: `supabase/functions/` or `edge-functions/` |
| checked | The command, script, or action that ran |
| result | Pass or fail, plus the output a reviewer can see |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Diagram | One mermaid on every runtime verify, in **Diagram** | Only when `deep_change` is set |
| Edge | Noted type. Local evidence `script` and `diagram`. No sub-skill | A `verify-edge` skill. Folding edge into backend so the proof stays a raw curl |
| Try it | Numbered manual steps, 1 to 8. Each step is an action and what the reviewer should see | Keeping the two-line pointer |
| Proof columns | Claim, Kind, Checked, Result | Leaving a single Evidence cell |
| Docs-only | **no behavior change**. Where still required. No diagram, no invented media or scripts | A diagram on a docs diff |

## Why this approach

`define.sh` already tells verify which evidence a type needs. Adding `diagram` there, and `edge` as a noted type, matches UI and database. The body contract lives in `check-pr-body.sh`, so a missing link, diagram, column, stdout fence, or step fails closed. `diff-scope.sh` sets `edge_changed` so `proof-check.sh` still demands a `.sh` when the path matches and `kinds.json` forgot `script`.

## Concrete steps

One worker. One checkout. Worktrees are banned. Own feature edits and the plan-folder recipe. Do not commit `docs/align/`. Do not edit dated plans. `SKILL.md` files in this tree are symlinks; edit the `.md` target.

1. `skills/development/shared/success/scripts/definitions.json`
   - Append `"diagram"` to the local `evidence` array of `ui`, `database`, `backend`, and `client`. Leave every deployed object unchanged.
   - Add type `edge`, status `noted`, with this note: `An HTTP handler at the edge. Local proof is a script the reviewer re-runs. No sub-skill.`
   - Local: `route` `pr-proof`, `evidence` `["script", "diagram"]`. Deployed: `route` `logging`, `evidence` `["log"]`. No `trace_id`, no `steps`, no `success`.

2. `define.sh`: accept type `edge`. `--help` names `edge`. Every key in `definitions.json` `.types` exits 0 for `--where local`.

3. `define.test.sh`
   - `edge` local: exit 0, `route` `pr-proof`, `status` `noted`, `evidence` contains `script` and `diagram`, no `success` key.
   - `ui` local `evidence` contains `diagram`.
   - Loop `.types` keys: `--type <key> --where local` exits 0.
   - Add `references/edge.md` to the success-sentence scan list.
   - Do not paste any `success[]` string into markdown.

4. `references/edge.md`. An edge function is an HTTP handler at the edge. Local proof is a plan-folder script. The script calls the function and prints the HTTP status, a response fragment, and a line `pass` or `fail`. Paste that stdout into Proof. Try it includes running the script. Deployed signals are logs. No sub-skill. Fake or local data only.

5. `success.md`: types table row `edge | noted`. References row for `edge.md`. `verify-change.md` Change types: Edge → no sub-skill, status noted, local evidence script and diagram. `monitor.md` Change types: Edge → noted, logging. `verify-ui.md` and `verify-database.md`: evidence kinds are the stdout `evidence` array (drop the hardcoded kind list). A runtime change also has a Diagram section.

6. Add `skills/development/build/verify-change/references/platter.md`. Present tense. Sections:

   | Section | Holds |
   | --- | --- |
   | Where | A link to each changed place (`path:line` or a forge permalink) and the screen URL or endpoint |
   | Diagram | One mermaid of the changed hop. The changed node is the one Where links. Omit when the body says no behavior change |
   | Proof | UI: images and/or video. Edge: the script path and its stdout. Otherwise the query, curl, or test output. Columns: Claim, Kind, Checked, Result |
   | Try it | 1 to 8 numbered steps. Each step is an action and what the reviewer should see. Include running the script when one exists |

   State that Checked is the command, script, or action, and Result is pass or fail plus the output. Docs-only: Where, and a Proof row that says no behavior change. No diagram and no invented media or scripts.

7. `assets/pr-body.md`: add **Where**, **Diagram**, and the Proof columns Claim, Kind, Checked, Result. Diagram sample is a fenced mermaid whose only edge is the text `Caller --> Changed`. Try it shows two numbered placeholder steps. Keep the unfilled template failing `check-pr-body.sh`.

8. `check-pr-body.sh` and `scripts/tests/check-pr-body.test.sh`. New logic in named functions. Enforce:
   - Headers always: What changed, Where, Risk, Review guide, Build, Proof, Try it.
   - **Diagram** required unless the body matches `no behaviou?r change`. When present, the Diagram section contains a ` ```mermaid ` fence.
   - Where contains a markdown link (`](`) or a backticked path that includes `/`.
   - The Proof header row is Claim, Kind, Checked, Result, in that order.
   - A Proof kind cell of `script`, `curl`, `query`, or `log` requires an opening fence in Proof whose language is not `mermaid`.
   - Try it: step 1 present, count 1 through 8. Over 8: `Try it: at most 8 steps (got N)`.
   - What changed: at most 8 non-blank lines. Over: `What changed: N non-blank lines (limit 8)`.
   - Delete the non-blank-lines-before-Proof check.
   - Body contains `Caller --> Changed` → `leftover template sample: example diagram`.
   - Tests: the filled body passes; three Try it steps pass; nine fail; a runtime body with no Diagram fails; a no-behavior body with no Diagram passes; a `script` kind with no stdout fence fails; the unfilled template fails; What changed over 8 lines fails.

9. `proof-check.mjs`: when `edge_changed` is true, and the scope is not the light docs/test path, and picked product kinds are not empty, require `\.sh` in the body (`proof:script`). Call it on every path, including picked kinds. `test-checks.sh`: `edge_changed` with a `.sh` passes; without a `.sh` reports `proof:script`; `kinds: []` plus the no-behavior line passes with `edge_changed` set.

10. `diff-scope.sh`: flag `edge_changed`. Match `supabase/functions/*`, `*/supabase/functions/*`, `edge-functions/*`, `*/edge-functions/*` before ui and backend, so `supabase/functions/hello/index.ts` is edge and not backend. Help text names the flag. `diff-scope.test.sh` covers that file and a non-edge `server/app.ts` (backend true, edge false). Existing flag tuples stay the same.

11. Point the playbooks at the platter. Replace "one or two lines", "at most 2 steps", "pointer", and "do not walk through" where they describe Try it. Files:
    - `verify-change.md` completion, PR description, and Not ready. PR description points at `references/platter.md`. Not ready: no diagram on a runtime change; no Where link; edge function with no script stdout; Try it over 8 steps or a step with no expected sight. Do not invent a diagram on the no-behavior path. Completion names Where, Diagram, Checked, Result, and the 1-to-8 steps.
    - `verify-change/README.md` "What the reviewer gets".
    - `references/kinds.md`: `diagram` is every runtime change, not only a deep or wide path. `script` names an edge function and says Try it runs that script.
    - `review-proof.md` eye table: Diagram missing on a runtime change; Where has no link; Proof result or stdout missing; edge function has no re-runnable script; Try it over 8 steps or a step that omits the action or the expected sight.
    - `implement.md` §2.6 bullet and the `script` role: an edge-function script prints status, body, and pass or fail. A runtime change ships the platter (images and/or video for UI).
    - `plan-implement-review.md`, `plan-implement-review-watch.md`: completion is the platter, not a two-line pointer.
    - `watch.md` evidence row: refresh Where, Diagram, Proof, and Try it.

12. Sibling folder `docs/plans/2026/12/2026-12-01_verify-platter/`. `kinds.json` kinds `script` and `diagram`, with a reason. `evidence.md` has `Date: 2026-12-01`, `## Proof`, and `PR: pending`. `verify.sh` runs, and prints one `PASS` or `FAIL` line each, then exits non-zero if any failed:
    - `skills/development/shared/success/scripts/tests/define.test.sh`
    - `skills/development/build/verify-change/scripts/tests/check-pr-body.test.sh`
    - `skills/development/chains/plan-implement-review/scripts/tests/diff-scope.test.sh`
    - `skills/development/build/implement/scripts/tests/test-checks.sh`
    - `check-pyramid.sh` on this plan
    - `check-evidence-dir.sh` on this folder with `--allow-pending`
    Commit `out/verify.txt` as that script's stdout only. No other dumps. No binaries.

13. Run, and leave green: the four suites above, `scripts/lint/check-skill-catalog.sh`, `scripts/lint/check-links.sh`, `scripts/lint/check-copies.sh`, `scripts/lint/lint-docs.sh`. Current docs stay free of the words `lint-docs.sh` rejects.

14. Commit on `cursor/verify-platter-a5a8` and push. Subject at or under 72 characters: `feat: hand reviewers a verify platter`. Git writes are pre-authorized. Do not open a pull request.

## Risks

- A body that still uses Claim, Kind, Evidence fails `check-pr-body.sh`. In-repo fixtures move with this change.
- An edge path is `edge_changed`. The proof is the script. A raw curl in the description is not required for that path.

## Design source of truth

No frame. Assess marked `ui` from the word UI. Nothing in this change is pixel authority.

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| api | happy | platter | `define.sh --type edge --where local` lists script and diagram and status noted | script |
| api | happy | platter | A body with Where, Diagram, Checked, Result, and two Try it steps passes `check-pr-body.sh` | script |
| api | critical | platter | A runtime body with no Diagram fails, nine Try it steps fail, and a script kind with no stdout fence fails | script |
| api | critical | platter | `edge_changed` without a `.sh` fails `proof-check.sh`; `supabase/functions/hello/index.ts` is `edge_changed` and not `backend_changed` | script |

## Out of scope

- A `verify-edge` or `monitor-edge` sub-skill
- Defining `edge` as status `defined`
- A reconciler for the cross-layer gap
- Editing dated plans, `verify.md`, or chain phase order
- Screenshots for this change
- Worktrees
