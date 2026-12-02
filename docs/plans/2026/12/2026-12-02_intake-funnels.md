# Intake funnels into one Kanban board

Date: 2026-12-02
**Branch:** `plan/intake-funnels`
**Status:** draft

## Context

Every station from `align` on assumes the work is known. Nothing in the line covers where cards come from, and nothing caps how many are in flight. This plan adds intake funnels upstream of `ticket`, a Kanban zone with a WIP limit downstream, and `monitor` as the bridge between them.

| Piece | Path | Role in this plan |
|---|---|---|
| [`align`](../../../../skills/development/plan/align/align.md) | `skills/development/plan/align/` | 62 lines, at budget; gets three small hooks |
| [`ticket`](../../../../skills/development/plan/ticket/ticket.md) | `skills/development/plan/ticket/` | Commitment point; the exit of every funnel |
| [`monitor`](../../../../skills/development/ship/monitor/monitor.md) | `skills/development/ship/monitor/` | Last column; feeds the outcome and the error funnel |
| [`watch`](../../../../skills/development/ship/watch/watch.md), [`deploy`](../../../../skills/development/ship/deploy/deploy.md) | `skills/development/ship/` | Kanban columns, unchanged |
| [chain](../../../../skills/development/chains/plan-implement-review-watch/plan-implement-review-watch.md) | `skills/development/chains/plan-implement-review-watch/` | Letters stay; zones regroup them |
| [`discover`](../../../../skills/understand/discover/SKILL.md) (scouts) | `skills/understand/discover/` | Parallel-search skill holding the name; renamed `scout` (D6) |
| Skill catalog, manifest | `skills/CATALOG.md`, `skills/repo/setup-repo/assets/skills-manifest.json` | Rows to rename and add |
| [`process-recording`](../../../../skills/writing/process-recording/SKILL.md) | `skills/writing/process-recording/` | Local transcription to reuse in mode A |
| README, `start-here`, `the-line.svg` | repo root, `skills/start-here/` | Show eight stations in one line; regroup into zones |

Read from: `feat/stations-deploy` `2c61c0a`. Decisions below are the user's; this plan records them as decided.

No runtime change: monitoring skipped.

## Decisions

### D1. Funnels converge on one board

Flow: source → `discover` (CDH) or `intake` (any other source) → triage (inside `intake`; `discover` hands its cards there) → `ticket` → Ready column.

| Funnel | Source | Entry |
|---|---|---|
| CDH discovery | Continuous Discovery Habits (Teresa Torres) | `discover` |
| Prod bugs | Bugs found in PROD | `intake` |
| Complaints | User complaints, support tickets | `intake` |
| New errors | Logs or monitoring; `monitor` output feeds it | `intake` |
| Examples only | Security and dependency alerts, tech debt | `intake` |

Shared exit for every funnel: draft cards → read-back → explicit human yes → `ticket`. No card is created without the yes.

### D1a. One generic `intake` skill; `triage` is a step inside it

| Item | Rule |
|---|---|
| `intake` | Any source in → triage → draft cards → read-back → explicit yes → `ticket` |
| `triage` | Named step inside `intake` (dedupe against the board, classify, rank); not its own skill. Simpler: one skill, one exit, no hand-off between two |
| Specific intakes | Prod bugs, complaints, errors, and others: later, only when a source needs handling `intake` cannot give. A mode or reference under `intake`, not a new skill |

### D2. Zones

| Zone | Stations | Rule |
|---|---|---|
| Upstream (intake) | discover, intake (with triage), align (discovery mode), ticket | Ends at `ticket`: the commitment point |
| Kanban | plan, implement, review, verify, watch, deploy | A pulled card flows under a WIP limit. Plan lives here; pulling is its first step (D5) |
| Bridge | monitor, column "Validating" | Results go back to the CDH outcome and to the error funnel |

### D3. `discover` skill (full CDH)

Order: outcome → opportunity solution tree → assumption tests → chosen bet.

`discover quick`, for people new to CDH. The mode prompt offers A, B, or C, and defaults to C when there is no voice tool and no file.

| Mode | Input | Rules |
|---|---|---|
| A. Dream recording | Audio or transcript | Transcribe locally or with the host's tool, never with an unapproved upload. Extract outcome, users, opportunities, and draft cards. List assumptions and gaps before the read-back: a monologue cannot confirm itself |
| B. Two-way voice | Live speech | Salesperson taking an order; must feel buttery smooth. Rules below |
| C. Typed | Text | 3 questions: outcome, who struggles, smallest test |

Mode B rules:

| Area | Rule |
|---|---|
| Turn size | ≤ ~12 words per AI turn; one ask per turn; slowed speech rate; calm pacing |
| Turn speed | No tool calls or long reasoning between turns; only an order-sheet update |
| Moves | Repeat back, offer two options, confirm |
| Adapt | Never re-ask a filled slot. Barge-in allowed; the interruption counts as the answer |
| Order sheet | outcome, who, pain, current workaround, smallest test, constraints, done-when |
| End | All slots full, or the user says "that's it" |
| Close | Chunked read-back; a yes per chunk |
| Voice tool | Host's own tool. Needs two capabilities: speak at a set rate, listen with barge-in. Repo ships no voice code |
| Host lacks either capability | One line, "no voice here"; offer A or C |
| Verification | Scripted replay of a sample session; fails on a long turn, more than one ask per turn, or a re-asked slot. Ear-feel stays a manual check |

All modes: same read-back, explicit yes before `ticket` creates anything, transcripts kept in the uncommitted topic dir.

### D4. `align` hooks (stays narrow)

| Hook | Change |
|---|---|
| Ticket as input | Accept a ticket key or URL; ticket → align direction |
| Bet link | Link the bet from `discover`, never copy it; add `Outcome:` line to `alignment.md` |
| No outcome | Suggest `discover quick`; never block |

Ticket order: discovery-mode align creates cards (align → ticket). Ticket-mode align starts from one card (ticket → align).

### D5. Board adapter (tracker-agnostic)

| Item | Rule |
|---|---|
| Trackers | Jira, GitHub issues, GitLab issues, others; reuse `ticket`'s `detect-tracker.sh` |
| WIP limit | Read from the board's column limits. No repo config |
| No limit on board | Ask the human |
| Pull | Not a station. First step of `plan`: adapter checks the WIP limit, then takes the top Ready card. At the limit → refuse to start a new card |

### D6. Rename scouts to `scout`; `discover` goes to CDH

| Item | Rule |
|---|---|
| `skills/understand/discover/` | Becomes `skills/understand/scout/`, skill name `scout` |
| `discover` | Name of the CDH skill (D3) |
| Synced repos | Re-run `setup-repo` `--upgrade` to pick up the rename; the notice says so |

## Why this approach

- One exit for every funnel (draft → read-back → yes → `ticket`) keeps outward writes behind a human yes, the rule `ticket` already enforces
- `ticket` as the commitment point keeps the upstream zone cheap to abandon; plan is costly, so it sits after the commitment
- WIP from the board, not repo config: one source of truth the team already edits
- `monitor` as the bridge closes the loop: an outcome gets measured, and new errors enter intake rather than dying in a log
- `align` at budget: hooks only; CDH method lives in `discover`

## Concrete steps

Later implementation slices. New paths are proposed; S0, S4, S6, and S7 edit existing files.

| # | Slice | Owned paths | Done when |
|---|---|---|---|
| S0 | Rename scouts → `scout` | `skills/understand/discover/` → `skills/understand/scout/` (dir, `SKILL.md` frontmatter, `README.md`), `skills/understand/README.md`, `skills/CATALOG.md`, `skills/repo/setup-repo/assets/skills-manifest.json`, `skills/repo/setup-repo/scripts/lib/setuplib/skills_sets.mjs`, `skills/repo/setup-repo/README.md`, links in `skills/development/plan/write-plan/write-plan.md` | No `understand/discover` link left; `check-skill-catalog.sh` and `check-links.sh` exit 0; `--upgrade` migrates old-name installs and prints the re-run notice |
| S1 | `discover` skill, full CDH | `skills/development/plan/discover/` (`SKILL.md`, `discover.md`, `assets/templates/`) | Outcome → tree → tests → bet; bet doc in topic dir; catalog and manifest rows |
| S2 | `discover quick` modes A, B, and C | `skills/development/plan/discover/references/quick.md`, `assets/order-sheet.md` | Mode prompt, defaults to C; shared read-back; yes gate before `ticket`; mode A reuses `process-recording` |
| S3 | Voice replay check | `skills/development/plan/discover/scripts/voice-replay.sh`, `scripts/tests/`, `assets/sample-session.json` | Exit 1 on a turn > ~12 words, > 1 ask, or a re-asked slot; tests cover each |
| S4 | `align` hooks | `skills/development/plan/align/align.md`, `assets/templates/alignment.md`, `scripts/check-align.sh` | Ticket input, `Outcome:` line, `discover quick` hint; `align.md` stays ≤ ~62 lines |
| S5 | Generic `intake` with `triage` step | `skills/development/plan/intake/` (`SKILL.md`, `intake.md`) | Any source text, file, or `monitor` final report in → triage → draft cards → read-back → yes → `ticket` |
| S6 | Board adapter and WIP check in `plan` | `skills/development/plan/ticket/scripts/board-*.sh`, `skills/development/plan/write-plan/write-plan.md` | Reads column limits per tracker; asks when none; exits 1 at limit; `plan` step 1 takes the top Ready card |
| S7 | Station regroup | `README.md`, `skills/start-here/SKILL.md`, `the-line.svg`, `skills/CATALOG.md` | Upstream, Kanban, and Bridge zones shown; letters unchanged; no `pull` station |
| S8+ | Specific intakes (optional, later) | `skills/development/plan/intake/references/<source>.md` | One slice per source (prod bugs, complaints, errors, others), only when that source needs handling S5 lacks |

Order: S0 first (frees the name); S1 → S2 → S3; S4 after S1; S5 and S6 independent; S7 after S0–S6; S8+ on demand.

## Risks

- Mode B feel depends on host latency; the replay check covers turn shape only, not ear-feel
- Trackers without column limits (plain issues) always ask; the WIP check in `plan` needs a cached answer per session
- Regrouping the line diagram touches the front door; mismatched names across README, `start-here`, and the SVG confuse new users

## Verification

No runtime change: pyramid skipped.

## Out of scope

- Writing any of S0–S8+
- Changing chain letters or `pir-args.sh` phases
- Auto-creating cards without a human yes
- Committing transcripts or align topic dirs
