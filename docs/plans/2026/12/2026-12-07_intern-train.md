# Intern train

Date: 2026-12-07
**Branch:** `cursor/intern-train-24cd`
**Status:** implemented

## Context

Add an intern-train skill and rule so a human trains an AI like an intern.

Align skipped: `assess.sh` size large, vagueness low, `suggest_align` false. Host cannot wait. Task names the four steps, the recording beats, per-type sessions, and verify-first.

Read from: `origin/main` `e9f58e35b9f4fb9a9d8bd3f96ba530bafa0c4ce9`.

User: ready-for-review PR; do not push `main`; do not merge.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Intern train | Four-step method to train the AI | Teaching the human: [teaching-mode](../../../../shared/conversation/teaching-mode.md) |
| Ticket type | UI/frontend, backend, BFF, or database | Tracker issue type |
| Step 4 | Trained for that type: AI does every beat, human watches | Cheer as tone, not a skip |

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Skill home | `engineering/intern-train/` (method, beside `tdd`) | `development/` (a stage), `repo/learn` (corrections, not shadowing) |
| Rule | `shared/intern-train.md`; on when the user trains, names a step, or gives a workflow recording | Block every untrained change |
| Class | `support` so `--skills core` links it | `design` (consumers miss the procedure) |
| Recording | [`process-recording`](../../../../writing/process-recording/SKILL.md) for transcript; do not file tasks | A second transcribe skill |
| Verify map | Point at existing verify/monitor subskills | BFF or backend subskills |
| Workflow notes | Consuming repo AI files | Public pack, recordings, transcripts |

## Why this approach

The four steps are a method, not a flywheel station. The rule is the floor (when it is on). The skill is the procedure: study a narrated recording, one type per session, verify first locally and first after deploy. Reverse of teaching-mode. Team-specific beats stay out of this public pack ([PRIVACY.md](../../../../repo/PRIVACY.md)).

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| intern-train | Rule plus skill, catalog, pointers | support ~80, docs ~80 | none | `shared/intern-train.md`, `engineering/intern-train/SKILL.md`, `AGENTS.md`, `CATALOG.md`, `repo/setup-repo/assets/skills-manifest.json`, `start-here/SKILL.md`, `engineering/README.md`, `shared/README.md`, `shared/skills-tree.md`, `shared/conversation/teaching-mode.md`, `docs/glossary.md` |

## Concrete steps

1. Rule `shared/intern-train.md`: four-step table; one type per session; verify first after the local edit and first after deploy; untrained type stays on step 1 or 2 until the human names 3 or 4; no recordings in a public pack.
2. Skill `engineering/intern-train/SKILL.md`: infer step; type → verify/monitor path; step 1 recording beats (ticket, local run, change, verify, tests, MR, review, deploy, CI/CD, merge, prod verify; recording order wins); steps 2–4; never mix types or skip verify.
3. Pointers: AGENTS.md floors + verify-first line; start-here route; CATALOG row; manifest `support`; skills-tree; engineering README; shared README; teaching-mode reverse link; glossary row.
4. `repo/setup-repo/scripts/check-copies.sh --fix`. `node repo/install-self-skills.mjs`.
5. `shared/check-skill-catalog.sh`, `shared/check-links.sh`, `shared/lint-docs.sh`, `repo/run-all.sh --changed origin/main`.

## Risks

- Default `--skills core` includes support; a `--skills` comma list that omits intern-train still has the rule
- `noted` backend/BFF verify paths stay thin; this change does not add subskills

## Acceptance criteria

- AC-1: Rule states the four steps, per-type sessions, and verify-first
- AC-2: Skill studies a narrated end-to-end recording on step 1 and maps each type to verify/monitor
- AC-3: Catalog, manifest, self-skill links, and AGENTS.md / start-here point at intern-train
- AC-4: Teaching the human stays teaching-mode

## Monitoring plan

No runtime change: monitoring skipped.

## Verification

No runtime change: pyramid skipped.

## Out of scope

- BFF or backend verify/monitor subskills
- Scripts that parse recordings
- Vendor hook adapters
- Merge to `main`
- Recordings or transcripts in git
