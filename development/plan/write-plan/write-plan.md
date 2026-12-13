---
name: write-plan
description: Write one durable plan markdown doc, then commit/push/ensure a PR exists. Use when the user asks to "make a plan", "write a plan doc", or /write-plan, before multi-step work that should leave a durable record, or when a chain names plan.
argument-hint: "[topic or task to plan] [align=<path>]"
---

# Write-plan

Write one plan markdown file, then **commit, push, and ensure a PR exists** (create only if none). That full sequence is done. Not an optional follow-up.

AI-agnostic: any agent that can edit files and run git, `gh` or `glab`. Helpers: `development/chains/plan-implement-review/scripts/` (repo-root-relative); each has `--help`.

## When to use

- User asks to "make a plan", "write a plan doc", `/write-plan`, `/plan`
- Before multi-step work that should leave a durable record
- A chain that names plan runs this skill and adds no steps
- [delegate-work](../../../shared/delegate-work.md) hands a plan here when it is more than a tiny note

Not for one-off bug fixes or already-finished work. After the plan exists, hand off with [`implement`](../../build/implement/implement.md) (that skill spawns; it does not write).

## Tracker comments

Work from a **tracker task** (e.g. Asana): follow [`../plan-implement-review/references/tracker-comments.md`](../../chains/plan-implement-review/references/tracker-comments.md). It is canonical; do not copy it here.

- Read existing comments **before** writing. If they already point at a plan/PR for this task, reuse it (overrides "always a new branch" in §0)
- After the plan PR exists, post **one Plan** comment. No task, no comments

## Pull first (Kanban)

1. Board exists (tracker not `none`): WIP check before any new card. `development/request/scripts/board-read.sh` (Jira, Linear: read the board through the host MCP into its `--help` shape) piped to `board-wip.sh [--wip NAME] [--ready NAME]`
   - Exit 1: at the limit. Refuse a new card; name the in-progress cards; stop. Exit 3: no limit on the board; ask the human once, rerun with `--limit N`, reuse it this session
   - Exit 0: no task named → take `next` (top Ready card) as the request. A named task or request replaces `next`, never the check
2. Assignee changes only at the pull (Ready → In progress): set it to the puller, overwriting the prior assignee; never re-set a prior owner after. Align, plan, and research write no assignee
3. Ticket known and WIP check passed (or no board): when work starts, move it to the board's in-progress status. Resolve the target from the tracker's available transitions or board columns; never guess a name (a workflow may have no status called "In Progress"). Already in progress or later → leave it. Assignee untouched. Cannot transition (no permission, no matching status) → one line saying so, continue
4. Last MR of a stack deployed to PROD (deploy proof in hand, monitor window starting; no monitor in the chain → at deploy proof): move each request the stack closes to the next status after in-progress, resolved as in step 3. Lead does it, via the repo's tracker skill; deploy and monitor stay read-only. A non-last MR moves nothing. Several requests → each one. Already at or past that status → leave it. Cannot transition → one line, continue

## Align first

1. `development/plan/align/scripts/assess.sh "<task>"` (absent → skip). `suggest_align` true → say why in one line (`reasons`), run [`align`](../align/align.md). Do not plan until `Aligned: yes`. Declined → write "align skipped by user" in Context
   - Plan spans repos or ≥3 slices → Context: `Lead: project AI per repo` ([implement §Project AI](../../build/implement/implement.md))
2. Align dir exists (`docs/align/<topic>/`, or `align=<path>`): `spec.md` is the scope source. Read `Request:` from `alignment.md` (filled, not `none`) → use it for the branch name and commit subjects; missing or `none` → [`request`](../../request/request.md) first. Fold spec, ADRs, glossary into the plan once (Terms, Decisions, Acceptance criteria sections). Start **Verification** from the request `## Testing Strategy`; extend it, do not open a new list. UI screens and states on the request fill **Design**. An `architecture.md` in the align dir lists agreed facts the code cannot hold. Merge those facts into the repo's current architecture doc (the stable file already in the repo, else `docs/architecture.md` or `doc/architecture.md` per the align convention). Commit that file with the plan. Skip the merge when the file is absent or still a fill-in. The align dir stays uncommitted. `(non-blocking)` open questions → Risks. `Aligned: no` or a `(blocking)` question → stop and ask
3. Bug (issue `kind` bug, triage class bug, or a fix): writeup is the intake issue or align `bug.md`. `development/intake/scripts/check-bug-writeup.sh` exits 0. Plan **Bug** section links that file and its Evidence table. Implement needs `--ready`
4. `ui` true: copy the spec's Design sources into the plan's **Design** section (design system, **Design source of truth** table, prototypes). No spec design → run [ui-design](../ui-design/ui-design.md) `quick` (asks once for Figma links; fidelity per [figma-fidelity](../../shared/ui/references/figma-fidelity.md)); it finds no system → a Risk row. Never leave the section out; implementer and reviewer treat only `exact` frames as pixel-authority. Also name the job, the primary action, and empty, loading, error, and success ([ui](../../shared/ui/ui.md))

## Scout first (Discovery and Technical Planning tasks)

Applies when ticket type is Discovery or Technical Planning, or user says the plan starts from unknowns. Skip when scope is known.

1. Run [`scout`](../../../understand/scout/SKILL.md) on the ticket's question. Targets: repos and forge projects the ticket names, else inferred. One wave, ≤8 scouts; forge slice optional. Read-only; writes nothing
2. Output into the plan:
   - **Answer**, **Corrections** → Context, Why this approach
   - **Gaps** → concrete steps or open questions
   - **Evidence** keeps `path:line` citations; unverified items stay marked unverified
   - **Read from** (refs, shas) → Context header
3. No scout transcripts in the plan. An agent that cannot spawn subagents reads the named targets itself, from the latest default branch

## Planner host (lead agent)

Any host that can plan, write the plan file, then delegate to implementers can run this skill as the lead ([implement §Project AI](../../build/implement/implement.md)). The plan file in the repo is the contract; host-native plan stores are drafts.

- Planner runs on the `smart` tier ([pick-model](../../../shared/pick-model.md)). Plan surfaces and delegation per host: [planner hosts](../../chains/plan-implement-review/references/implementers.md#planner-hosts)
- Host plan store → copy the final plan to this skill's path; never leave the only copy there
- Unknown host: ask the agent to write the plan file; separate background process per implementer

## 0. Always start from fresh latest main (non-negotiable)

Before writing any plan file, leave the current feature branch and start clean. **Exception:** tracker comments already point at a plan/PR for this task → reuse that head (see Tracker comments).

1. Uncommitted work on the current branch: never mix into the plan branch. Exception: an untracked align dir moves aside, then back once the branch exists; it stays uncommitted
2. `development/chains/plan-implement-review/scripts/fresh-branch.sh <branch-name>`: fetches, creates the branch from `origin/<default>` only. Prefer plan header `**Branch:**` (e.g. `plan/<topic>`)
   - Exit 3 (dirty tree, fetch failed, branch exists) → stop, tell the user. Never invent a base. Never stash
   - **Never** branch from, or write the plan on top of, feature-branch commits
3. Only then: write the plan under `docs/plans/…`

## 1. Write the file

- Location: `docs/plans/<YYYY>/<MM>/` (create month folder if missing). No `docs/plans/` → match the repo's existing convention; do not invent a third pattern
- Filename: `YYYY-MM-DD_kebab-case-topic.md` (real current date)
- No `docs/plans/` convention in the repo, or a no-commit rule (§2) → never commit the plan doc or its sibling folder into the product MR; keep them untracked in a scratch path. The product MR holds only product files
- Omit a sibling evidence folder when proof is the declared gate or kinds is empty. Plan does not create it; verify does not create it. Script implementers add it only for `script` / `curl` / `query` recipes
- Mirror the structure of existing files in that folder. Floor:
  - Header: title, **Date**, **Branch**, **Status**
  - Context
  - Why this approach
  - Slices (§1c)
  - Concrete steps, grouped by slice
  - Risks (open non-blocking align questions)
  - Design (UI work): design system, Design source of truth, prototypes
  - Bug (bug task: link the writeup; [bug-repro](../../../shared/bug-repro.md); never paste the seven sections)
  - Monitoring plan (monitored runs; §1a)
  - Criteria (when a list exists; §1d)
  - Verification (top-of-pyramid: system + api only; §1b)
  - Out of scope
- Grep or confirm every file, symbol, table, or route named. Unsure → say so in the plan. Never invent paths
- Dense: tables over prose; no filler
- Slice tables hold scope and intent only: no PR/MR ids, counts, or status; link, never copy ([source-of-truth](../../../shared/source-of-truth.md))

## 1a. Monitoring plan (changes that deploy)

A run whose phases include `monitor` (`pirvwdm`, `apirvwdm`, `m`, `phases=…,monitor`), or a user who asks for one, carries a **Monitoring plan** section. Otherwise offer it in one line for a change that deploys, and move on. Build from [`monitoring-plan.md`](../../ship/monitor/assets/templates/monitoring-plan.md); `development/ship/monitor/scripts/check-plan.sh <plan>` exits 0.

- Signals derive from acceptance criteria (align spec `AC-n` ids when present). Every criterion maps to a signal
- Baseline captured **before** deploy: name when and how (query, time range)
- Each signal names a failure action and an owner
- Size the window to risk: UI copy or style-only change → one post-deploy look at the live page and a healthy/degraded verdict, no windowed run; backend, data, config changes keep windows
- Rare-path signal (edge-case log, failing third-party call): mark `rare=<pre-merge test>` in the threshold so no events reads healthy ([rare signals](../../ship/monitor/monitor.md#rare-signals))
- Docs-only or test-only change: write `No runtime change: monitoring skipped.`

## 1b. Verification pyramid

Runtime change: a **Verification** section (`## Test layers` is the same heading). Contract for ATDD, test, and script implementers. Starts from the request `## Testing Strategy`, then the observables the human agreed in align or in this plan. Implementation under them may change; these tests should not. Inner tests stay out of the table except Writer=`test` (declared gate).

`development/build/verify-change/scripts/check-pyramid.sh <plan>` exits 0. Shape: [pyramid](../../build/verify-change/references/pyramid.md).

| Layer | What | Cases | Writer |
| --- | --- | --- | --- |
| system | UI, REST, or other in-system observable | happy, critical, and/or common; few | `atdd` or `test` |
| api | Talks to the app; no external services | happy, critical, and/or common; few | `atdd` or `test` |
| (script rows) | Same observables as a shell recipe | happy, critical, and/or common; few | `script` |

Each row: Layer, Cases, AC, Observable, Writer. Observable is what a person or API caller sees ("user clicks Save and the row appears", "POST /items creates an item"). Align spec **Verification** folds in here with the acceptance criteria. Writer=`test` means the repo-declared gate ([repo declaration](../../build/verify-change/references/verify-change_repo-declaration.md)).

No runtime: `No runtime change: pyramid skipped.` under **Verification**.

## 1c. Slices

Cut the work into conceptual slices here, before code. [`implement`](../../build/implement/implement.md) runs them in order; it never invents them.

| Column | Content |
| --- | --- |
| Name | kebab-case, unique |
| Concept | The one behavior or seam it lands: thin vertical path or natural seam ([small-mrs](../../../shared/small-mrs.md#how-to-keep-it-small)) |
| Est. size | Rough changed lines and files per budget check (app, support, docs) |
| Depends on | Slice names, or `none` |
| Owned paths | Globs when known, else `TBD` |

- Concept picks the cut; the estimate only checks it. Estimate over a warn budget → cut again
- Contract price `fixed_bill_usd` is assembled before `request` by [outcome-billing](../../../engineering/outcome-billing/README.md). This stage does not estimate it or assemble it. Est. size stays changed lines and files
- Contract price `fixed_bill_usd` is assembled before `request` by [outcome-billing](../../../engineering/outcome-billing/README.md). This stage does not estimate it or assemble it. Est. size stays changed lines and files
- Each slice = one commit- or MR-sized unit. Order safest first ([Stacks](../../../shared/small-mrs.md#stacks-one-ticket-safest-first)); `Depends on` fixes the order
- Small work: one row

## 1d. Criteria

Work that arrives with a list of criteria (contract terms, RFP requirements, client asks, acceptance criteria): a **Sources** table and a **Criteria** table. Rule: [criteria-list](../../../shared/criteria-list.md). `development/plan/write-plan/scripts/write-plan_check-criteria.sh <plan>` exits 0. Exit 1 (unmapped Change, missing source type, missing citation) blocks implement.

Sources (Type, Location): `spec`, `rfp`, `message`, `reply`, `approval`. `none` when that type is absent. Expand implied obligations (deploy cadence, payment trigger, acceptance, warranty start) into rows.

| Column | Content |
| --- | --- |
| Id | `AC-n` from align, or `C-n` |
| Criterion | The item, one row each |
| Change | Slice or step that fulfills it. Blank = unmapped |
| Source | Location that stated the item |

Skip line (exact): `No criteria list: table skipped.` Every incoming item is a row. Align `AC-n` ids reuse those ids.

Numbered list: `<plan-stem>.requirements.json` in the same commit ([strict-requirements](../../../shared/strict-requirements.md)). `development/build/verify-change/scripts/verify-change_check-requirements.sh <plan> --pending` exits 0.

## 2. Commit, push, PR

A repo, org, or user rule against committing plan docs wins (look in the repo's `AGENTS.md` or rules dir, the user's global instructions, memory; unsure or none found → steps below). Then: add the plan path to `.git/info/exclude`, run the plan checks on the local path, skip steps 1-3, hand workers and reviewers the local path, never link a repo path to the plan from a PR/MR body or tracker comment. Step 4 opens the PR from the implementation work.
Any commit while an untracked plan exists: stage by explicit path; never `git add -A` or `git add .`.

1. Confirm still on the plan branch from §0 (base = `origin/main`, only plan commits). If an **open PR already exists for this topic/plan**, prefer that PR's **head branch** (checkout + push there) over a brand-new branch
2. Commit **only** the plan file(s) and sidecar, never the align dir. `git status` first. Do not sweep unrelated dirt
3. Push with `-u`
4. **PR: check before create. Never open a second PR for the same work.** `development/chains/plan-implement-review/scripts/pr-find.sh <branch> <topic-token>` (token = kebab topic slug or task id; read-only). Act on `action`:
   - `reuse` → push to `head_pr`; optionally refresh body via `development/build/verify-change/scripts/post-description.sh` (never bare `glab mr update --description` / `gh pr edit --body`) and title via `--title`
   - `conflict` (exit 1) → same-topic PR on another head (`topic_prs`): check out that head and land the plan there, or stop and report. Never create
   - `create` → open a **draft** PR/MR against the default branch (`gh pr create --draft` / `glab mr create --draft`). Plain title (`--draft` adds the `Draft:` prefix; fail on `Draft: Draft:` at create); body = plan summary + Verification rows from §1b
   - One PR per head branch, per plan file, per task. Prefer **one** PR that later holds plan + implementation (not plan-only + fix)
5. Report the PR URL as the final output (and to parent skill state if inside plan-implement-review). Tracker task origin → post the Plan comment (see Tracker comments)

## Integration with plan-implement-review

Plan builder inside `/plan-implement-review`:

1. Run this skill fully (fresh main → file + draft PR)
2. Write `/tmp/pir-<topic>/state.json`: `plan_path`, `plan_branch`, `plan_pr`, `topic`
3. `write-plan_check-criteria.sh` → count and `max_rounds`. PIR sets state from that unless `max-rounds=` was explicit
4. Hand off to implement. Do not implement unless user said plan-only is false (full loop)

`plan-builder=self`: orchestrator agent runs these steps itself. `plan-builder=<profile-id>`: spawn that profile with this file as instructions + user task.

## Anti-patterns

- Starting a new plan when tracker comments already point at a plan/PR for this task
- Writing a plan while on a feature branch / stacking on feature commits
- Creating a PR without `pr-find.sh` saying `create`
- Opening a second PR for the same head branch, same Asana topic, or same plan file
- Plan-only PR **and** separate implementation PR when one PR can hold both
- Plan file with no PR when a durable plan was asked for (and none exists yet)
- Asserting code locations without verification
- No Slices section, or slices cut by file path instead of concept
- Implementing the plan in the same turn unless the user asked for the full loop
- Planning while `suggest_align` is true unless the user declined align
- Planning a discovery or technical-planning ticket from memory or a stale checkout when `scout` could gather context first
- Coding against a design frame whose fidelity nobody confirmed
- Monitored run with no Monitoring plan, or baseline first captured after the deploy
- Leaving agreed architecture facts only in the uncommitted align dir
- Planning a bug with no writeup link, or pasting the seven sections into the plan
- Criteria list with no Criteria table, or a table that drops an item
- Numbered list with no sidecar

## Related

- Sibling skill [`implement`](../../build/implement/implement.md) (`/implement`): codes the plan; same one-PR rules
- [`plan-implement-review`](../../chains/plan-implement-review/plan-implement-review.md): full loop
- [`scout`](../../../understand/scout/SKILL.md): parallel scouts for the context a discovery or technical-planning plan starts from
- [`align`](../align/align.md): spec, ADRs, glossary this plan folds in; [ui-design](../ui-design/ui-design.md): design system, prototypes, and fidelity
- [`monitor`](../../ship/monitor/monitor.md): runs the Monitoring plan after the PROD deploy
