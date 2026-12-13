# Align conversation and doc kinds

Date: 2026-12-01
**Branch:** `cursor/align-doc-kinds-9d36`
**Status:** draft

## Context

Read from: `origin/main` `c20d853`.

`skills/development/plan/align/scripts/assess.sh` on this task: size medium, vagueness low, `suggest_align` false. No ticket.

The align playbook caps a round at four questions. `rules/docs-current-or-dated.md` already splits current docs from dated snapshots. `rules/ban-comments.md` and `rules/clean-code.md` already push names over comments. No `doc-*.md` files exist in this repo. `align.md` and `SKILL.md` are byte-identical, and the same is true of `write-plan` and `review-code-quality`.

## Terms

| Term | Meaning |
| --- | --- |
| Ballpark | A ticket or task blurb. Scope comes from the conversation, not from that blurb |
| Intake | A recording, or files and resources the human points at, read before questions |
| Architecture delta | `architecture.md` in the align dir: agreed facts the code cannot hold |
| Historical | Point-in-time doc. Date name, dated folder, or `doc-<n>.md` |
| Current | Stable name, rewritten in place, no historical commentary |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Where the two doc kinds live | Rewrite `rules/docs-current-or-dated.md` | A second rule file |
| Kind name in that file | Historical. Other files may still say Dated; the rule says Dated means Historical | A repo-wide rename |
| Id shape | `doc-<n>.md`, n a positive integer, no leading zero. Higher n is later | Freezing every numbered markdown file |
| Dated folder | Any path segment `YYYY-MM-DD` | Treating `docs/plans/YYYY/MM/` as frozen |
| Live plans | `docs/plans/**` stays editable Current text for the linter | Freezing a plan that this loop still edits |
| Stale current docs | Rule + review judgment. No staleness script | A script that guesses which facts drifted |
| Self-documentation | Absolute rule in `ban-comments.md`. Doc gate in the docs rule. Each links the other | A third rule |
| Architecture facts | Align writes an uncommitted delta. `write-plan` commits it into the repo architecture doc | Committing the align scratch dir |
| Question cap | Remove it. Short rounds, further rounds allowed | A higher cap |

## Why this approach

The dated-versus-current split already exists, so the historical id and the doc gate belong in that file. Self-documentation already lives next to the comment ban. Align stays a scratch conversation; the durable context is the current architecture doc, which is why a later session can ask less.

## Concrete steps

One slice. One checkout. Do not edit this plan file.

1. Replace `skills/development/plan/align/align.md` with the playbook below. Then `cmp` it to `SKILL.md` after copying so the pair stays byte-identical. Keep the Scripts table and the Related list as they are today.
2. `skills/development/plan/align/scripts/tests/playbook.test.sh`: step order is Intake, then Confirm the work, then Find related docs, then Write after they answer. Assert `ballpark`, `process-recording`, `architecture.md`, `End the turn`, `Human names the work`, `Host cannot wait`. `assert_not_contains` for `≤ 4 questions`.
3. `scripts/new-doc.sh`: accept kind `architecture` the same way as `glossary` (topic-dir file, never overwrite). Usage line lists it. Template `assets/templates/architecture.md`:

```markdown
# Architecture: {{TITLE}}

Facts the code cannot hold. Present tense.

- {{fact}}
```

   `scripts/tests/new-doc.test.sh`: one case, path `docs/align/template-gallery/architecture.md`, heading `# Architecture: Template Gallery`. Do not require `architecture.md` from `check-align.sh`.
4. `skills/development/plan/write-plan/write-plan.md` and its byte-identical `SKILL.md`. In **Align first** item 2, after the DRY sentence, add: An `architecture.md` in the align dir lists agreed facts the code cannot hold. Merge those facts into the repo's current architecture doc (the stable file already in the repo, else `docs/architecture.md` or `doc/architecture.md` per the align convention). Commit that file with the plan. Skip the merge when the file is absent or still a fill-in. The align dir stays uncommitted. Add anti-pattern: Leaving agreed architecture facts only in the uncommitted align dir.
5. Rewrite `rules/docs-current-or-dated.md` to the text below. The Banned bullet is copied verbatim from the file you replace (do not retype that word list into any other file). Keep the file at 40 lines or fewer. `scripts/lint/check-copies.sh --fix` refreshes `skills/repo/setup-repo/assets/rules/docs-current-or-dated.md`.
6. `rules/ban-comments.md`, then `--fix` the asset copy. After the opening paragraph add: Self-documentation is absolute. Err toward another name, constant, function, or test. Code that reads beats a comment and beats a doc. Replace the design-quirk row with: A name, a test, or the commit message. A doc only when the fact cannot live in code, linking `docs-current-or-dated.md`. Stay at 40 lines or fewer.
7. `rules/clean-code.md`, then `--fix`. Item 13: Docs are current or historical, never a diff narrative, linking the docs rule. Code states what it can; a doc is for the rest. History bullet: History only in historical docs: a date-named file, `doc-<n>.md`, an ADR, a postmortem. Leave the live-plan bullet.
8. One-line pointers, phrase `current or historical` (Dated may remain where it means the date scheme):
   - `rules/README.md` docs row
   - `AGENTS.md` floors bullet and the `lint-docs.sh` script row (date file, `doc-<n>.md`, a `YYYY-MM-DD` folder; `docs/plans/` stays editable)
   - `AI-setup/AGENTS.md`
   - `skills/repo/setup-repo/assets/CLAUDE.snippet.md`
   - `skills/repo/setup-repo/README.md` docs-lint sentence: historical docs
   - `skills/development/review/review-code-quality/review-code-quality.md` and byte-identical `SKILL.md`: a current doc whose claim contradicts the code is a finding; a current doc that reads like a changelog is a historical doc in the wrong place
   - `skills/CATALOG.md` align row and `skills/development/plan/README.md`: Two-way context conversation before planning
   - `skills/development/plan/align/README.md` opening: recording or pointed files, then clarifying questions; ticket is a ballpark; historical ADRs; architecture delta
9. `scripts/lint/lint-docs.sh` and the asset copy (byte-identical via `--fix`). Historical class, first match, and `docs/plans/**` is never historical:
   - basename `YYYY-MM-DD-<slug>.md` → date (today's header check)
   - basename `doc-<n>.md` (`^doc-[1-9][0-9]*\.md$`) → id. Header in the first 10 lines `Id: n` must equal n. Missing or mismatch fails. Edit past whitespace fails. Delete fails. Same violation ids as dated docs (`dated-doc-edited`, `dated-doc-deleted`) plus `dated-doc-missing-id` and `dated-doc-id-mismatch`
   - any other path segment exactly `YYYY-MM-DD` → folder. `Date:` matches that segment. Missing or mismatch uses the dated header violation ids
   - else Current, including every file under `docs/plans/`
   Extract helpers so each function stays under the profile-b error cap (40) and near the warn cap (20).
10. Extend `scripts/tests/lint-docs.test.sh`. Existing cases stay green. Add:
    - untracked `doc-4.md` with `Id: 4` passes; without `Id` fails `dated-doc-missing-id`; `Id: 5` fails `dated-doc-id-mismatch`
    - committed `doc-3.md`, edit past whitespace fails, delete fails, whitespace-only edit passes
    - `docs/log/2026-01-05/note.md` with matching `Date:` passes as an add; a content edit fails; missing `Date` fails; a mismatched `Date` fails
    - `docs/plans/2026/12/2026-12-01_topic.md` content edit with no time-relative wording passes

## Playbook

```markdown
---
name: align
description: Short two-way conversation to agree the work, then write spec, ADRs, glossary, alignment brief, and an architecture delta before planning. Use for "align on", /align, a large or vague task, a UI task with a design, or phase A0 of the plan-implement-review chain (apirw).
argument-hint: "<task or path to a document> [topic=<slug>]"
---

# Align

Work with the human first. Agree what work needs doing, in writing, before `write-plan`. Scratch docs only: no code, no branch, no PR. `write-plan` commits the architecture delta.

## Outputs

Per topic dir, default `docs/align/<topic>/`. Working notes only: never committed. `scripts/new-doc.sh` detects repo doc layout (`docs/`, `doc/`, shared `docs/adr/` or `adr/`) and prints `convention`: tell the human which it chose.

| Doc | Kind | Holds |
|---|---|---|
| `alignment.md` | Current | work restated in ≤ 5 lines, agreed, assumptions, open questions, `Aligned: yes\|no`, `Confirmed by:`, `Request:` (`none` until [`request`](../../../../development/request/request.md) fills it) |
| `spec.md` | Current | goal, users, scope, non-goals, numbered acceptance criteria (`AC-1`…), Verification (top-of-pyramid `system` + `api` observables, not unit tests), constraints, design sources, decisions (links to ADRs), open questions marked `(blocking)` or `(non-blocking)`. Glossary terms marked `[[term]]` |
| `adr/YYYY-MM-DD-<slug>.md` | Historical | `Date:`, `Status:` proposed, accepted or superseded, `Supersedes:`, Context, Decision, Alternatives, Consequences. Never edited after accept; a later ADR supersedes it ([docs-current-or-dated](../../../../rules/docs-current-or-dated.md)) |
| `glossary.md` | Current | term, definition, synonyms to avoid, source. Second table: terms the human uses differently than the code |
| `architecture.md` | Current | agreed facts the code cannot hold, merged into the repo architecture doc by `write-plan`. Omit the file when there are none |

## Steps

1. **Intake.** Ticket or task text is a ballpark, not the scope. Restate outcome, in, out in ≤ 5 lines. `scripts/assess.sh` → size, vagueness, ui in one line
   - Source, one of: a recording ([`process-recording`](../../../writing/process-recording/SKILL.md); transcript is evidence) or files the human points at (read them). Neither yet → ask which, **end the turn**
   - Clarifying questions for what the source leaves unknown. No count cap. One decision each, a default + one reason, free text. `AskUserQuestion` when available. Shortest round that unblocks; further rounds are allowed
   - **End the turn.** No docs, no files, no defaults. Host cannot wait → print restatement + questions, stop. Never `Aligned: yes`
2. **Confirm the work.** Replies update the restatement. Loop until the human confirms. Then `scripts/new-doc.sh alignment <topic>`. `Aligned: no`
3. **Find related docs.** `scripts/find-related-docs.sh <topic words>`. Read every hit and the current architecture doc. Link; never copy. Conflict → ask which holds, end the turn. Do not ask what a doc answers. Superseded ADR stays; write one that supersedes it
4. **Ask remaining gaps.** Same round rules as step 1. `ui` true → [figma-fidelity](references/figma-fidelity.md). **End the turn** each round
5. **Write after they answer.** `scripts/new-doc.sh spec|adr|glossary|architecture <topic> [--slug S]`, then fill. Every `[[term]]` has a glossary row. One ADR per real alternative set. `architecture` only for a fact code cannot hold
6. **Read back.** ≤ 10 lines. Ask for explicit yes. **End the turn.** Yes → `Aligned: yes` and `Confirmed by:`. Else `Aligned: no`, loop to step 4
7. **Validate and hand off.** `scripts/check-align.sh <topic dir>` exits 0. Scratch stays uncommitted. No request (`find-request.sh` exit 1) → [`request`](../../../../development/request/request.md), then `write-plan`; else `write-plan` with that request. It folds scratch into the plan once and commits the architecture delta. Next session asks only what architecture does not answer

## Rules

- Human names the work. Do not invent it. Label assumptions `Assumption:`; keep out of Agreed until they confirm
- Answering your own questions, filling defaults, or writing spec before the work is confirmed → restart at step 1
- Two docs disagree → stop, ask, end the turn
- `Aligned: yes` needs explicit yes in this conversation, a named Confirmed by, and no open `(blocking)` question
- Current docs describe today; decisions go in historical ADRs
- Keep each round short. Back-and-forth continues until the human confirms. A fixed questionnaire is not the conversation
- Chain stops after this phase until `Aligned: yes`
```

Scripts and Related stay the lines already in `align.md`. If the playbook exceeds 70 lines, shorten Related to the `ticket`, `write-plan`, and chain links. Do not shorten Steps or Rules.

## Docs rule

```markdown
# Docs: current or historical

Every doc is one kind. Pick at creation; never mix. The filename stays `docs-current-or-dated.md`. Elsewhere, "Dated" means Historical.

| Kind | Describes | Name | Edited later? |
| --- | --- | --- | --- |
| **Historical** | True at one point in time | `YYYY-MM-DD-<slug>.md`, a `YYYY-MM-DD` folder, or `doc-<n>.md` | No. Typos only. Supersession is another historical doc |
| **Current** | True today | Stable name: `architecture.md`, `README.md` | Yes. Rewrite in place |

Default: **Current**. History, decisions, postmortems, meeting notes, reviews, benchmarks, migration records: **Historical**. A file under `docs/plans/` is the live plan and stays editable.

## Code before a doc

Code wins. Self-documentation is absolute ([ban-comments](ban-comments.md)): err toward another name, constant, function, or test.

A doc is for what code cannot hold. Third-party service config is the usual case: console settings, webhook URLs, sender ids (Twilio). Point at the code that calls the service.

## Current docs

- Present tense. No historical commentary. The system as it is
- Banned: <copy the existing Banned bullet verbatim>
- Rewrite the sentence. No appends, no strikethrough
- Prior state belongs in a historical doc, linked from here
- Stale is wrong. On each edit, check claims against the code. Delete a stale sentence; do not annotate it

## Historical docs

- Accurate at their id. Written as of that id. No hindsight
- Date: file `YYYY-MM-DD-<slug>.md`, or any path segment `YYYY-MM-DD`. First lines `Date: YYYY-MM-DD` match that date. `Supersedes:` when replacing one
- Id: `doc-<n>.md`, n a positive integer, no leading zero. Higher n is later. Walk n, n−1, … backward. First lines `Id: n`
- The superseded file stays. Other docs link it as evidence, not as current truth

## Choosing

Trust it today → Current. A moment, decision, or event → Historical. Both → Current states the fact and links the record. Code can say it → no doc.

## Enforcement

- `lint-docs.sh [BASE]` fails time-relative wording on changed Current docs, and an edit past whitespace, a delete, or a bad header on a Historical doc. `docs/plans/` is Current for this check
- Review: a Current doc that reads like a changelog, or a claim the code contradicts, is a finding
```

## Acceptance criteria

- AC-1: Align playbook has Intake, a recording or pointed files, no four-question cap, ticket as ballpark, and an architecture delta. `playbook.test.sh` passes
- AC-2: `new-doc.sh architecture` scaffolds `architecture.md` and `new-doc.test.sh` passes
- AC-3: `write-plan` commits the architecture delta with the plan and leaves the align dir uncommitted
- AC-4: `rules/docs-current-or-dated.md` is the only kind rule, names Historical and Current, the doc gate, Twilio-style config, and both id schemes
- AC-5: `lint-docs.test.sh` passes, including `doc-<n>.md`, a dated folder, and an editable file under `docs/plans/`
- AC-6: `check-copies.sh` exits 0. Ban-comments states self-documentation is absolute and points at the docs rule for the doc exception
- AC-7: `review-code-quality` flags a current claim the code contradicts

## Risks

- A consumer repo that already named a living doc `doc-<n>.md` would see the next edit fail. This repo has no such file
- Quoting the banned-word list inside a Current doc fails `lint-docs.sh`. The rule file is on the skip path. Copy that bullet only into the rule file
- Twin playbooks drift if only one of the pair is edited

## Verification

No runtime change: pyramid skipped.

## Manual verification

- `skills/development/plan/align/scripts/tests/playbook.test.sh`
- `skills/development/plan/align/scripts/tests/new-doc.test.sh`
- `scripts/tests/lint-docs.test.sh`
- `scripts/lint/check-copies.sh`
- `scripts/lint/lint-docs.sh`
- `scripts/lint/check-links.sh`

## Out of scope

- Renaming `docs-current-or-dated.md` or rewriting every Dated mention (monitor, context-reuse, and the rest)
- Creating `docs/architecture.md` in this repo
- Changing how `ticket` files a tracker item after `Aligned: yes`
- Requiring gap-free `doc-<n>` sequences, or a `Previous:` header
- A script that detects stale facts
- Freezing files under `docs/plans/`
