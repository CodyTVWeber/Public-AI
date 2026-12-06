# Retro pipeline

Date: 2026-12-06
**Branch:** `cursor/retro-pipeline-68f1`
**Status:** implemented

## Context

Read from: `origin/main` `4e82b9e66a484eb9e06da374e31f6e8bbf8da5f8`.

Existing retro skill: [`repo/learn`](../../../../repo/learn/SKILL.md). Harvest: `repo/learn/scripts/harvest.mjs`. Reuse that skill. Do not add a second retro skill.

Align skipped: `assess.sh` size large, vagueness low, `suggest_align` false. The user named sources, schema, reuse of `learn`, public AI file edits, periodic lookback, and an unmerged PR.

Scope (this PR, unmerged): detection, opportunity records, aggregation, lookback CLI, adapters with synthetic fixtures, `learn` rewrite, AGENTS.md / rules trigger. No merge to `main`.

## Terms

| Term | Meaning here | Other meaning |
| --- | --- | --- |
| Opportunity | A detected correction, frustration, disagreement, or rework signal as one JSON record | [discover](../../../../development/plan/discover/SKILL.md): a customer need on the opportunity solution tree |
| Hit | One harvest line `{turn, role, kind, excerpt}` | — |
| Cluster | Opportunities that share a fingerprint | — |
| Proposal | A cluster at or above `--min` that names a public AI file change | — |
| Lookback | Scheduled scan of stored sessions, not the live turn | — |
| Adapter | Source → envelope. Core stays source-free | Vendor hook adapters under `adapters/<vendor>/` |

Add a glossary row for Opportunity in the same change.

## Decisions

| Decision | Choice | Rejected |
| --- | --- | --- |
| Owner | Extend `repo/learn` | A new skill, an intake sub-intake, or `discover` opportunities |
| Record | Opportunity JSON wrapping a harvest hit plus source fields | Intake `signal` shape (wrong kinds and route) |
| Detect | Keep `harvest.mjs`; add `disagreement` and `rework` | A second regex engine |
| Live fetch | Adapters read files (fixtures or an export dir). MCP/`gh` dump is the agent's job | Scripts calling Cursor MCP |
| Unconfirmed source | Adapter returns fixtures, `access.confirmed=false` | Fake live success |
| Store | State under `$PUBLIC_AI_LEARN_STATE` (default XDG state). Never the git tree | Committing transcripts or live JSONL |
| PR of AI files | Script prints proposals. `learn` (muscles) edits AGENTS.md / `shared/` and opens a PR | Script pushing a PR |
| Mid-conversation trigger | Rule in `shared/frustration-fix-agent.md` plus one AGENTS.md bullet | A vendor hook (Claude-only) |
| Cadence jobs | Documented prompts. Human enables Cursor Automation / Grok Bot | Creating a live automation from this PR |

## Why this approach

Harvest already flags correction, frustration, preference, hook, denied, error. Lookback is the same detector on exported sessions. Intake signals route bugs into the factory; these records route agent-setup misses into `learn`. One owner: `repo/learn`.

## Architecture

```mermaid
flowchart LR
  subgraph sources [Sources]
    Live[Live chat]
    Cloud[Cursor cloud export]
    PR[Cursor PR comments export]
    Grok[Grok Bot stub]
    Chat[Chat JSONL]
  end
  subgraph skeleton [repo/learn scripts]
    Adapters[adapters]
    Harvest[harvest.mjs]
    Opp[opportunity.mjs]
    Agg[aggregate.mjs]
    Look[lookback.mjs]
  end
  subgraph muscles [learn skill]
    Frame[Frame learnings]
    Edit[Edit AGENTS.md / shared/]
  end
  Live --> Harvest
  Cloud --> Adapters
  PR --> Adapters
  Grok --> Adapters
  Chat --> Adapters
  Adapters --> Harvest
  Harvest --> Opp
  Opp --> Agg
  Look --> Adapters
  Agg --> Frame
  Frame --> Edit
```

| Piece | Where it runs | How it connects |
| --- | --- | --- |
| `harvest.mjs` | Local Node, any host | JSONL in, hits out |
| `opportunity.mjs` | Local Node | Hit + envelope → opportunity |
| `aggregate.mjs` | Local Node | Opportunity JSONL → clusters / proposals |
| `lookback.mjs` | Local CLI | Adapters → harvest → opportunity → aggregate |
| Adapters | Same CLI | Read `--dir` or bundled fixtures |
| `learn` skill | Any consuming AI | Consumes opportunity JSONL or lookback stdout |
| Cursor Automation | Cursor cloud, human-enabled | Cron prompt: export sessions, run lookback, load `learn` on proposals |
| Grok Bot routine | Bot host, human-enabled when API exists | Same prompt against the grok-bot adapter |
| Mid-conversation | Every consuming AI that loads AGENTS.md / rules | Harvest last user turn; hit → load `learn` |

## Cadence

| Piece | Cadence | Owner |
| --- | --- | --- |
| Mid-conversation harvest | Each user turn that matches harvest kinds | Consuming AI, always-on rule |
| `lookback.mjs` | On demand | Human or scheduled job |
| Cursor Automation | Daily `15 6 * * *` (06:15 UTC) | Human enables; prompt in `references/pipeline.md` |
| Grok Bot routine | Daily, same clock, once access is confirmed | Stub until then |
| PR comment scan | With lookback (`cursor-pr` adapter) | Same job as lookback |
| Proposal PR | When a cluster `count >= --min` (default 3) | `learn` skill after lookback |

## Data sources

| Source | Adapter | Access | Confirmed | Tests |
| --- | --- | --- | --- | --- |
| Live chat | none (skill runs harvest on the host transcript) | Host transcript or last user text | yes | harvest tests |
| Chat JSONL | `adapters/chat-transcript.mjs` | `--dir` of `*.jsonl` | yes | fixtures |
| Cursor cloud sessions | `adapters/cursor-cloud.mjs` | MCP `list-cloud-agents` + `batch-fetch-details`, dumped to `--dir` | dump path yes; MCP from a bare cron **unconfirmed** | fixtures only |
| Cursor / GitHub PR comments | `adapters/cursor-pr.mjs` | `gh api` dump or `--dir` of review-comment JSON | `gh` when authenticated; tests never call `gh` | fixtures |
| Grok Bot sessions | `adapters/grok-bot.mjs` | unknown | **unconfirmed** | fixtures, `confirmed: false` |

Never commit real transcripts, personal data, tokens, or credentials.

## Opportunity schema

Canonical file: `repo/learn/schema/opportunity.json`. Example: `repo/learn/references/opportunity.md`.

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `id` | string | yes | sha256 of `source`, `source_id`, `turn`, `kind`, `excerpt` |
| `source` | enum | yes | `live`, `chat-transcript`, `cursor-cloud`, `cursor-pr`, `grok-bot` |
| `source_id` | string | yes | Session, PR, or file id from the source |
| `kind` | enum | yes | harvest kinds plus `disagreement`, `rework` |
| `turn` | integer | yes | 1-based |
| `role` | string | yes | harvest `role` |
| `excerpt` | string | yes | Clipped, ≤ 240 chars |
| `fingerprint` | string | yes | Normalized tokens for clustering |
| `occurred_at` | string | no | ISO timestamp when the source has one |
| `raw_ref` | string | no | Pointer (`path#turn`). Never the full transcript |

Kinds: `correction`, `frustration`, `disagreement`, `rework`, `preference`, `denied`, `error`, `hook`.

Envelope (adapter stdout, one JSON object per session): `{source, source_id, occurred_at, raw_ref, access, messages}` where `messages` is JSONL text harvest already accepts.

## First draft: public AI file text

AGENTS.md Rules, after the frustration bullet:

- Mid-conversation correction, disagreement, frustration, or rework: run [`harvest.mjs`](repo/learn/scripts/harvest.mjs) on the transcript or the last user turn. Any hit → load [`learn`](repo/learn/SKILL.md) with those opportunity records. Lookback: [`lookback.mjs`](repo/learn/scripts/lookback.mjs). Pipeline: [`pipeline.md`](repo/learn/references/pipeline.md)

`shared/frustration-fix-agent.md` Signal table, add:

| Signal | Looks like |
| --- | --- |
| Correction | "No", "wrong", "instead", "undo" at the start of a user turn |
| Disagreement | "I disagree", "you misunderstood", "not what I meant" |
| Rework | "Do it again", "start over", "try again", back-and-forth on the same miss |

Do: on any of those, run harvest; hits become opportunities; load `learn`. Do not wait for session end. Periodic lookback is `lookback.mjs`, not a substitute for this turn.

`shared/conversation.md`: one index row pointing at that rule.

Vendor entry files stay redirects ([agent-source](../../../../shared/agent-source.md)).

## Slices

| Name | Concept | Est. size | Depends on | Owned paths |
| --- | --- | --- | --- | --- |
| detect-record | Harvest kinds plus opportunity wrap and schema | support ~250, docs ~80 | none | `repo/learn/scripts/harvest.mjs`, `repo/learn/scripts/lib/opportunity.mjs`, `repo/learn/scripts/lib/fingerprint.mjs`, `repo/learn/schema/opportunity.json`, `repo/learn/references/opportunity.md`, harvest + opportunity tests |
| adapters-lookback | Source adapters, aggregate, lookback CLI | support ~400, docs ~80 | detect-record | `repo/learn/scripts/adapters/`, `repo/learn/scripts/aggregate.mjs`, `repo/learn/scripts/lookback.mjs`, `repo/learn/references/pipeline.md`, adapter/aggregate/lookback tests and fixtures |
| skill-rules | `learn` consumes any-source opportunities; consuming AIs auto-activate | docs ~120 | adapters-lookback | `repo/learn/SKILL.md`, `AGENTS.md`, `shared/frustration-fix-agent.md`, `shared/conversation.md`, `shared/README.md`, `repo/README.md`, `docs/glossary.md`, `CATALOG.md`, copies under `repo/setup-repo/assets/rules/` |

`detect-record` and `adapters-lookback` are the feature role. `skill-rules` is feature (AI files). Plan-folder recipe is the script role.

## Concrete steps

### detect-record

1. `harvest.mjs`: add user kinds `disagreement` and `rework` with the patterns in Decisions / harvest tests. Keep `--help` kinds list in sync. File stays under ~200 lines.
2. `scripts/lib/fingerprint.mjs`: lowercase, strip punctuation, drop a stopword list, keep up to 8 tokens, join with space; empty → the kind.
3. `scripts/lib/opportunity.mjs`: `fromHit(hit, envelope)`, `problems(row)`, `idOf(...)`. `problems` empty ⇔ schema-valid. Sources and kinds as one list each (easy to change).
4. `schema/opportunity.json`: JSON Schema draft matching `problems()`.
5. `references/opportunity.md`: one example record (fictional). No real names.
6. Tests: disagreement and rework fire; assistant text still ignored; `fromHit` fills `id` and `fingerprint`; `problems` rejects missing `source` / empty `excerpt` / unknown kind; same inputs share `id`.

### adapters-lookback

7. Each adapter: `name`, `access()` `{confirmed, how, live}`, `load({dir, fixturesDir})` → envelopes. Missing dir with `confirmed: false` → fixtures, exit 0. Unknown flag on lookback → exit 2.
8. `chat-transcript.mjs`: each `*.jsonl` in `--dir` is one envelope, `source_id` = basename.
9. `cursor-cloud.mjs`: reads `*.json` session dumps `{id, createdAt, transcript}` (transcript = JSONL string or message array). Maps to harvest JSONL. `access.how` names MCP `list-cloud-agents` and `batch-fetch-details`. Live MCP from cron: unconfirmed.
10. `cursor-pr.mjs`: reads `*.json` arrays of `{id, body, path, created_at}` as user-role JSONL. `access.how` names `gh api` pull review comments. Tests never spawn `gh`.
11. `grok-bot.mjs`: `confirmed: false`. Always fixtures. `access.how` says the session export is unconfirmed.
12. `adapters/load.mjs`: name → adapter. Unknown name → throw with the known list.
13. `aggregate.mjs`: stdin or file of opportunities. Group by `fingerprint`. `--min` default 3. Stdout JSON `{clusters:[{fingerprint, count, kinds, sources, ids, proposal}]}`. `proposal` is `{target:"public-ai-files", hint:"<kinds>: <fingerprint>"}` when `count >= min`, else `null`.
14. `lookback.mjs`: `--source NAME` (repeatable, default all), `--dir DIR`, `--fixtures`, `--min N`. Load adapters, harvest each envelope, wrap opportunities, aggregate, print `{opportunities, clusters, access[]}`. `--help` names sources and cadence pointer `references/pipeline.md`.
15. `references/pipeline.md` (Current doc): architecture table, cadence table, data-source table. Present tense. No time-relative words.
16. Fixtures under `scripts/tests/fixtures/`: fictional user text only (`No, use the other branch`, `I disagree with that split`, `Do it again`). Three same-fingerprint chat turns for the proposal path; two for the null-proposal path; one grok-bot file so the stub is exercised.
17. `.privacyallow`: add a `file` line for each fixture path if privacy flags them. Name those files in the PR.

### skill-rules

18. Rewrite `repo/learn/SKILL.md` (≤ ~60 lines): input is opportunity JSONL from any source; harvest the live transcript when no file is given; lookback stdout is valid input; clusters with `proposal` become public AI file candidates first; keep the artifact table, privacy route, read-back, report.
19. AGENTS.md and `shared/frustration-fix-agent.md` text as in **First draft**. `shared/conversation.md` index row. `shared/README.md` one-line pointer if the rule blurb changes. `repo/README.md` learn row: opportunities from any source.
20. `repo/setup-repo/scripts/check-copies.sh --fix` so `assets/rules/` matches.
21. `docs/glossary.md`: Opportunity (learn record vs discover tree). `CATALOG.md` learn one-liner. `shared/skills-tree.md`: lookback adapters → harvest → `learn`.
22. Skill class stays `other`. No vendor hook.

## Acceptance criteria

- AC-1: Harvest on `I disagree with that split.` prints `disagreement`; on `Do it again.` prints `rework`
- AC-2: `opportunity.problems` on a full record is `[]`; on `{kind:"nope"}` is non-empty
- AC-3: Three opportunities with the same fingerprint and `--min 3` print a cluster whose `proposal` is non-null
- AC-4: Two opportunities with that fingerprint print `proposal` null
- AC-5: `lookback.mjs --fixtures` prints at least one opportunity and an `access` row for `grok-bot` with `confirmed` false
- AC-6: `lookback.mjs --source missing` exits 2

Fixture files contain no real personal names, emails, tokens, or live session ids (feature tests, not a pyramid row).

## Verification

| Layer | Cases | AC | Observable | Writer |
| --- | --- | --- | --- | --- |
| system | happy | AC-1 | `harvest.mjs` on JSONL user turns `I disagree with that split.` and `Do it again.` prints `kind` `disagreement` then `rework` | script |
| api | happy | AC-2 | Node import of `problems` on a schema-valid record returns `[]`; on `{kind:"nope"}` returns a non-empty array | script |
| api | happy | AC-3 | `aggregate.mjs --min 3` on three same-fingerprint opportunities prints `proposal.target` `public-ai-files` | script |
| api | critical | AC-4 | `aggregate.mjs --min 3` on two same-fingerprint opportunities prints `proposal` `null` | script |
| system | common | AC-5 | `lookback.mjs --fixtures` stdout JSON has `opportunities.length >= 1` and an `access` object `{source:"grok-bot", confirmed:false}` | script |
| system | critical | AC-6 | `lookback.mjs --source missing` exits 2 | script |

## Monitoring plan

No runtime change: monitoring skipped.

## Out of scope

- Creating or enabling a Cursor Automation in the user's account
- A live Grok Bot API client
- Committing or retaining real transcripts
- Changing intake signals or discover opportunity trees
- Vendor-specific hook adapters for harvest
- Auto-merge of proposal PRs

## Risks

| Risk | Handling |
| --- | --- |
| Harvest false positives on "still" / "again" | Keep existing frustration regex; add tests that a thanks-only turn is quiet |
| Cursor MCP unavailable from cron | Adapter file-only; pipeline.md marks cron MCP unconfirmed |
| Grok Bot API absent | Stub + `confirmed: false` |
| Opportunity vs discover glossary clash | Glossary row in this change |
| Privacy gate on fixtures | Fictional text; `.privacyallow` `file` lines only if the hook flags a path |
