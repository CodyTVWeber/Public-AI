# Cursor Grok pairing, review stops at R

Date: 2026-11-28
**Branch:** `cursor/grok-pairing-review-r-7ea2`
**Status:** draft

## Context

Read from: `origin/main` `14a7bff3f1329e610687598c7fb39e8df30caf0c`. `471da534` is an ancestor. The commits between them change the align skill's wording. They do not change the pairing tables, `pir-args.sh`, or the alias bodies this plan edits. The catalog `align` cell and the PIRW A0 paragraph move with that merge; leave both.

`skills/align/scripts/assess.sh`: size small, vagueness low, ui false, `suggest_align` false. Aligned: yes. One repo. Docs and one shell test. No product runtime.

User: on Cursor/Grok, planner and reviewer use Grok 4.7 high; implementer and fixer use Grok 4.6 medium. Verify is its own skill. A letter range that ends at R does not include V.

`SKILL.md` files in this pack are symlinks. Edit the `.md` target.

Cursor Task `model` slugs on this host:

| Family | Slugs |
| --- | --- |
| Grok 4.6 | `cursor-grok-4.6-low`, `cursor-grok-4.6-medium`, `cursor-grok-4.6-high`, `cursor-grok-4.6-xhigh` |
| Grok 4.7 | `grok-4.7-low`, `grok-4.7-medium`, `grok-4.7-high`, `grok-4.7-xhigh` |

Tracked files do not name a Grok CLI 4.6 or 4.7 id. `skills/plan-implement-review/scripts/run-implementer.sh` sets the CLI model on the `grok-medium`, `grok-low`, and full-effort arms. Leave that id.

## Terms

| Term | Meaning | Avoid |
| --- | --- | --- |
| review | Station R. Read-only stages on the branch against the plan, then the regression gate | Calling proof or verify a review stage |
| verify | Station V and `/verify` (`skills/verify/verify.md` loads verify-change). Proof on the PR body | Auto-running it when the range ends at R |
| implementer | Background worker that writes the product from the plan (`role=feature`, plus atdd/script when the plan names those rows) | The orchestrator editing inline |
| fixer | That same implementer, resumed with review findings, same Task model | A high-effort agent for fix rounds |
| planner | Agent that writes the plan (`write-plan`) | A cheaper model synthesizing the plan |
| reviewer | Agent that runs `review` | The implementer reviewing itself |
| Cursor/Grok | Cursor host, Task `model` set to a slug above | Claude pairings; a CLI model id |

| Term | Target | Code on this branch |
| --- | --- | --- |
| apir | Align through review | `skills/apir/apir.md` passes `phases=align,plan,implement,review,verify`. `insert_verify` adds verify again when it is missing |
| pir, ir | End at review | `skills/pir/pir.md`, `skills/ir/ir.md`, and `skills/implement-review/implement-review.md` pass a list that includes verify. Catalog rows for `pir` and `ir` already say review |
| review | Stop at R | `plan-implement-review.md` and `plan-implement-review-watch.md` say `pir-args` inserts verify when the run implements or watches |
| grok-medium | Cursor Task `cursor-grok-4.6-medium` | `implementers.md` says the same family as the Grok 4.5 orchestrator |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Planner and reviewer on Cursor/Grok | Task `model` `grok-4.7-high` | One high model for every role; Grok 4.6 medium for the planner |
| Implementer and fixer on Cursor/Grok | Task `model` `cursor-grok-4.6-medium` (profile `grok-medium`). Resume uses that same slug | Defaulting the implementer to `grok-4.7-high` |
| Mechanical plan | Profile `grok-low`, Task `model` `cursor-grok-4.6-low` | Sending mechanical work to the high orchestrator |
| Claude | Sonnet/Opus orchestrator → Haiku implementer, unchanged | Retuning Claude in this change |
| Ranges that end at R | `needs_verify` does not insert. `/apir`, `/pir`, `/ir`, `phases=plan,implement,review` stop at review | Keeping insert on implement+review |
| Letter V | `/verify` stays a skill. `apirv` and `pirv` are `pir-args` aliases that list verify themselves | A new skill directory for `apirv` or `pirv`; dropping verify |
| Watch ranges | Insert verify when the list has review and watch and lacks verify, so indices stay contiguous (review=3, verify=4, watch=5) | A gap in `validate_phases` |
| CLI fallback | Keep the model id `run-implementer.sh` already sets. `run-implementer.test.sh` stays | Inventing a 4.6 CLI id |

## Acceptance criteria

- AC-1: On Cursor/Grok, implementer and fixer spawn with `cursor-grok-4.6-medium` (profile `grok-medium`). Resume keeps that slug
- AC-2: On Cursor/Grok, planner and reviewer use `grok-4.7-high`
- AC-3: `/apir`, `/pir`, `/ir`, and `phases=plan,implement,review` do not insert verify
- AC-4: `/verify` remains a separate skill. Letter V still selects it
- AC-5: `review` does not run verify or `review-proof`

## Why this approach

Cursor selects the worker with Task `model`. Profile ids `grok-medium` and `grok-low` stay what `implementer=` already accepts. Pairing tables name the slug. The CLI script stays a fallback with the id it already has. The implementer is not the orchestrator's high model. The fixer is a resume, so the slug matches launch (`MODEL_SWITCH_INCOMPATIBLE_AGENT` when it does not).

`validate_phases` requires each index to be the previous index plus one. `review,watch` is 3 then 5, so it fails closed unless verify is inserted. Implement+review is already 2 then 3. Insert there is what pulls V into R. Drop that arm. `apirv` and `pirv` spell V in the alias string, so a caller who wants verify does not depend on insert.

`review` already skips `review-proof`. Sentences that call verify "the phase after this one" still read as part of R. Point at `/verify`.

Resolved phases after `insert_verify`:

| Input | Phases |
| --- | --- |
| empty args (`$ALL`) | `plan,implement,review,verify,watch` |
| `apir`, `align-plan-implement-review`, `pir`, `plan-implement-review`, `ir`, `implement-review`, `phases=plan,implement,review` | end at `review` |
| `apirv` | `align,plan,implement,review,verify` |
| `pirv` | `plan,implement,review,verify` |
| `rw`, `review-watch` | `review,verify,watch` |
| `irw`, `implement-review-watch` | `implement,review,verify,watch` |
| `review,watch,monitor` | `review,verify,watch,monitor` |
| `apirw`, `apirvw`, `pirw`, `pirvw`, `apirwm` | already list verify (unchanged) |
| `review-only`, `phases=review` | `review` |
| `verify`, `verify-only` | `verify` |

## Concrete steps

`scripts/check-privacy.sh` flags a token shaped `letters-digits.digits`. `.privacyallow` on this commit has:

```
cursor-grok-4\.6-(low|medium|high|xhigh)
grok-4\.7-(low|medium|high|xhigh)
```

Leave those regexes. Write the full Task slug on any new line. Extend the allow file only when a new line fails the check. Do not add a CLI 4.6 id.

Current docs (`scripts/lint/lint-docs.sh`): present tense. Do not add time-relative wording.

1. Pairing. Name the Task slugs. Keep Claude rows. Keep profile ids.

| File | Edit |
| --- | --- |
| `skills/plan-implement-review/references/implementers.md` | `grok-medium`: Task `cursor-grok-4.6-medium`. `grok-low`: Task `cursor-grok-4.6-low` for a mechanical plan. Selection: Cursor/Grok orchestrator → `grok-medium`, or `grok-low` when the plan is mechanical. Claude Sonnet/Opus → `claude-haiku`. Resume: same Task model. CLI model cell stays the script's id |
| `skills/plan-implement-review/plan-implement-review.md` | Default pairing table. Phase B "Preferred: background agent" step 1 and the spawn `model` bullet: `cursor-grok-4.6-medium` / `cursor-grok-4.6-low`. Rounds 2–3 keep that slug. `plan-builder=self` on Cursor/Grok is `grok-4.7-high`. A spawned planner uses that Task model, not `grok-medium` |
| `skills/plan-implement-review/README.md` | Default pairing table and the `grok-medium` note. Leave the Claude row and the full-effort profile row |
| `skills/implement/implement.md` | Spawn: table below. Budget effort stays `medium`. This skill spawns the implementer and the fixer, not the planner or the reviewer |

| Role | Cursor/Grok Task `model` |
| --- | --- |
| planner | `grok-4.7-high` |
| reviewer | `grok-4.7-high` |
| implementer | `cursor-grok-4.6-medium` |
| fixer | same slug as launch |
| mechanical implementer | `cursor-grok-4.6-low` |

2. `skills/plan-implement-review/scripts/pir-args.sh`

- `needs_verify`: true only when the comma list contains `review` and `watch` and does not contain `verify`. Delete the implement+review arm
- `insert_verify`: still places `verify` immediately after `review` when `needs_verify` is true
- `phase_index` and `validate_phases`: unchanged
- Split case arms:

| Alias | Echo |
| --- | --- |
| `apir`, `align-plan-implement-review` | `align,plan,implement,review` |
| `apirv` | `align,plan,implement,review,verify` |
| `pir`, `plan-implement-review` | `plan,implement,review` |
| `pirv` | `plan,implement,review,verify` |

- `ir` / `implement-review` stay `implement,review`. `irw` stays `implement,review,watch`. `rw` / `review-watch` stay `review,watch`. Watch aliases that already echo `$ALL` stay
- Usage text: insert runs when the list includes watch and lacks verify. `apirv` and `pirv` list verify themselves. Ranges that end at review do not

3. `skills/plan-implement-review/scripts/tests/pir-args.test.sh`. Expected phases:

| Case | Expect |
| --- | --- |
| `phases=ir` | `implement,review` |
| `implement-review` | `implement,review` |
| `pir`, `plan-implement-review` | `plan,implement,review` |
| `pirv` | `plan,implement,review,verify` |
| `apir` | `align,plan,implement,review` |
| `apirv` | `align,plan,implement,review,verify` |
| `align-plan-implement-review` (add this pair) | `align,plan,implement,review` |
| `phases=plan,implement,review` | `plan,implement,review` |
| `--default plan,implement,review` | `plan,implement,review` |

Leave: empty default `plan,implement,review,verify,watch`; `rw` and `review-watch`; `irw` and `implement-review-watch`; `pirw`, `pirvw`, `apirw`, `apirvw`, `apirwm`; `review,watch,monitor`; `review-only`; `phases=plan,implement,review,verify` (no second insert); explicit `phases=rw` beating `--default`.

Run `skills/plan-implement-review/scripts/tests/pir-args.test.sh`. Do not run `skills/plan-implement-review/scripts/tests/run-implementer.test.sh` for this change.

4. Alias one-liners. Description and body `phases=` match the letter spelling. `SKILL.md` is the symlink.

| File | `phases=` |
| --- | --- |
| `skills/apir/apir.md` | `align,plan,implement,review` |
| `skills/pir/pir.md` | `plan,implement,review` |
| `skills/ir/ir.md` | `implement,review` |
| `skills/implement-review/implement-review.md` | `implement,review` |
| `skills/CATALOG.md` | `apir` row: Align through review |

Leave watch-range bodies (they already list verify): `skills/apirw/apirw.md`, `skills/apirvw/apirvw.md`, `skills/apirwm/apirwm.md`, `skills/pirw/pirw.md`, `skills/pirvw/pirvw.md`, `skills/irw/irw.md`, `skills/implement-review-watch/implement-review-watch.md`, `skills/rw/rw.md`, `skills/review-watch/review-watch.md`.

Catalog rows for `pir`, `ir`, and `implement-review` already end at review. Leave them.

5. Prose that still attaches verify to every review.

| File | Edit |
| --- | --- |
| `skills/plan-implement-review/plan-implement-review.md` | Opening loop ends at the regression gate. Verify runs when parsed phases include it. Configuration cell: drop "verify is inserted after review". Review section: replace "When implement and review both run, `pir-args` inserts `verify`". Phase V stays, and it runs only when verify is in the run |
| `skills/plan-implement-review-watch/plan-implement-review-watch.md` | Description: `/apir` stops after review. Alias-table intro: insert only when the run includes watch and lacks verify. Table is the resolved list: `ir`, `pir`, `apir` end at review; add `pirv` and `apirv` rows that include verify; watch rows stay. Setup item 5: a range that ends at review does not add verify |
| `skills/verify-change/verify-change.md` | Insert sentence: watch and missing verify, not "implements or watches". `/apir`, `/pir`, `/ir` do not insert. `/verify`, `apirv`, `pirv`, and watch-range aliases include verify. Review-only stays review |
| `skills/verify-change/README.md` | Same fact. `/pir` and `/apir` are not in the insert list |
| `skills/review/review.md` | Description, the opening paragraph, and the `review-proof` sentence: this skill does not run `/verify` or `review-proof`. `/verify` is the next station |

`skills/verify/verify.md` stays the alias of verify-change.

## Risks

- (non-blocking) CLI id for `grok-medium` / `grok-low`. Resolved here: keep the id in `run-implementer.sh`. No 4.6 CLI id in tracked files
- (non-blocking) Watch-range insert. Resolved here: keep it so `review` then `watch` stays contiguous
- `irw` and `rw` echo a list without verify; insert fills it. Their skill bodies already pass an explicit verify list. Both paths must agree
- Catalog `rw` and `review-watch` say "Review, then watch". Resolved phases include verify. Leave the one-liners
- `docs/plans/2026/11/2026-11-28_verify-phase.md` and `docs/plans/2026/11/2026-11-28_verify-phase/evidence.md` still say `pir` and `apir` insert verify. Dated. Leave them
- Empty `pir-args` (no `--default`) stays plan through watch, which includes verify. That default is not `/apir`
- A Task slug that drops the family prefix or the effort suffix fails the privacy check. Write the full slug from the table in Context
- `apirv` and `pirv` are argument aliases. They have no skill directory and no catalog row. `/apirv` as a skill name does not resolve until something loads `pir-args`

## Out of scope

- Claude pairing, profile ids, and the full-effort Grok profile row
- Phase index order. Verify stays 4, between review and watch
- Deleting `/verify`, verify-change, or `review-proof`
- Letting `validate_phases` accept a gap
- `skills/plan-implement-review/scripts/run-implementer.sh` and `skills/plan-implement-review/scripts/tests/run-implementer.test.sh`
- Skill directories, manifest `aliases`, or catalog rows for `apirv` and `pirv`
- `README.md` and `skills/start-here/SKILL.md` (stations are already separate letters; `/apirvw` is A through W)
- The dated verify-phase plan and its evidence index
- Product runtime, ATDD, and plan-folder evidence

## Monitoring

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.
